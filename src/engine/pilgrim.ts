/**
 * 5.108 비아토르 (천인 · 순례 인도자).
 * - 고유 장치 「순례길」(pilgrimage): recharge 초마다 이정표 하나, maxCharges 개까지.
 *    · 지도를 한 번 누르면 그곳에 이정표가 서고, 가장 가까운 내 병력과 그 둘레(gather)의 무리가 줄지어 걸어간다
 *    · 걷는 동안(순례) 빠르고 덜 다친다. 닿으면 걸음이 가득 차고 체력을 되찾는다
 *    · 「걸음」: 내 병력은 step 만큼 걸을 때마다 한 걸음씩 쌓아(maxSteps 까지) 강해지고, 오래 멈춰 있으면 하나씩 잃는다
 * - 패시브 「뒤처진 이를 먼저」: 순례 중에 체력이 절반 아래인 병력은 걷는 동안 낫는다.
 * - 교리 (패시브 대신): 맨발 · 돌아오는 길 · 길 위의 노래.
 * - 스킬: 지팡이 내리치기 · 샘물 · 앞장서는 빛. 궁극기 「끝없는 행렬」.
 * 무작위를 쓰지 않는다.
 */
import { holdHere } from './holdHere';
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { addTakenBuff, keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { dazeUnit } from './rift';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { formationSlots, keepInArea } from './simulation';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type PilgrimMech = Extract<CommanderMechanic, { type: 'pilgrimage' }>;
type Stone = NonNullable<MechanicState['waystones']>[number];
type March = NonNullable<UnitState['march']>;
type ParadeRun = Extract<UltRun, { kind: 'endlessParade' }>;

/** 순례에 나서려면 이정표가 이만큼은 떨어져 있어야 한다 */
export const NEAR = 130;
/** 오래 걸려도 이만큼 지나면 순례가 끝난다 */
export const MARCH_MAX = 16;
/** 멈춘 뒤 걸음을 잃기 시작하는 시간 · 하나를 잃는 간격 */
export const REST = { after: 9, every: 1.5 };
/** 뒤처진 이를 먼저 */
export const WEARY = { below: 0.5, perSec: 0.04 };
/** 맨발: 걸음 한도에 더한다 */
export const BAREFOOT = 5;
/** 돌아오는 길: 체력이 이보다 낮으면 이정표로 데려온다 */
export const RETURN = { below: 0.3, reach: 620, max: 4, heal: 0.25, guard: 0.5, sec: 3 };
/** 길 위의 노래: 순례자 곁의 적 */
export const SONG = { radius: 110, dps: 32, slow: 0.7 };
/** 궁극기에 휩쓸린 보스가 받는 피해 */
export const PARADE = { width: 95, tick: 0.5, boss: 0.7, steps: 1 };
const FX_LIFE = 3, FOREVER = 1e9;

export type WaDoc = 'bare' | 'back' | 'song';
const DOC_OF: Record<string, WaDoc> = { wa_docBarefoot: 'bare', wa_docReturn: 'back', wa_docSong: 'song' };
export const waDocOf = (s: BattleState, who: MechanicOwner): WaDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'viator' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function pilgrimMech(s: BattleState, who: MechanicOwner): PilgrimMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'pilgrimage' ? m : null;
}
export const wayCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).wayCharges ?? 0;
export const stepsOf = (u: UnitState): number => u.steps?.n ?? 0;
export const maxStepsOf = (s: BattleState, m: PilgrimMech, who: MechanicOwner): number => m.maxSteps + (waDocOf(s, who) === 'bare' ? BAREFOOT : 0);

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.side === 'player' && u.hp > 0 && !isStructure(u));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const heal = (u: UnitState, n: number): void => { u.hp = Math.min(u.stats.maxHp, u.hp + n); };
/** every 초마다 한 번 (소수 오차로 건너뛰지 않게 조금 더한다) */
const tickNow = (t: number, every: number, dt: number): boolean => Math.floor(t / every + 1e-6) !== Math.floor((t - dt) / every + 1e-6);
function pushFx(s: BattleState, f: NonNullable<BattleState['wayFx']>[number]): void {
  const list = (s.wayFx ??= []);
  list.push(f);
  if (list.length > 48) list.shift();
}

/* ───────────── 걸음 ───────────── */

function renew(s: BattleState, u: UnitState): void { const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time); }
/** 걸음 수를 바꾸고 능력치 버프를 갈아 끼운다 */
export function setSteps(s: BattleState, m: PilgrimMech, u: UnitState, n: number, who: MechanicOwner): void {
  const next = Math.max(0, Math.min(maxStepsOf(s, m, who), n)), st = (u.steps ??= { n: 0, walked: 0, restAt: s.time });
  if (next === st.n) return;
  st.n = next;
  u.buffs = u.buffs.filter((b) => b.key !== 'waSteps');
  if (next > 0) u.buffs.push({ key: 'waSteps', until: FOREVER, modifiers: [{ stat: 'attackDamage', op: 'mul', value: m.stepAttack * next }, { stat: 'damageTaken', op: 'mul', value: -m.stepGuard * next }] });
  renew(s, u);
}
function walk(s: BattleState, m: PilgrimMech, u: UnitState, dt: number, who: MechanicOwner): void {
  const st = (u.steps ??= { n: 0, walked: 0, restAt: s.time }), v = Math.hypot(u.vel.x, u.vel.y);
  if (v > 8) {
    st.walked += Math.min(v, 240) * dt; st.restAt = s.time;
    if (st.walked >= m.step) { st.walked -= m.step; setSteps(s, m, u, st.n + 1, who); }
  } else if (st.n > 0 && s.time - st.restAt > REST.after && tickNow(s.time - st.restAt, REST.every, dt)) setSteps(s, m, u, st.n - 1, who);
}

/* ───────────── 순례길 ───────────── */

/** 이 자리를 누르면 길을 나설 무리 (가장 가까운 내 병력과 그 둘레). 없으면 빈 배열 */
export function pilgrims(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): UnitState[] {
  const m = pilgrimMech(s, who);
  if (!m) return [];
  const mine = troops(s, who).filter((u) => u.stats.moveSpeed > 0 && u.siegeState !== 'sieged' && u.siegeState !== 'deploying');
  let lead: UnitState | null = null, bd = m.maxDistance ** 2;
  for (const u of mine) { const d = dist2(u.pos, pos); if (d <= bd && d >= NEAR * NEAR) { bd = d; lead = u; } }
  return lead ? mine.filter((u) => dist2(u.pos, lead!.pos) <= m.gather ** 2 && dist2(u.pos, pos) >= (NEAR * 0.6) ** 2) : [];
}
export const wayValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean =>
  wayCharges(s, who) >= 1 && pos.x >= 0 && pos.y >= 0 && pos.x <= ctx.mission.map.width && pos.y <= ctx.mission.map.height && pilgrims(s, pos, who).length > 0;

export function startPilgrimage(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = pilgrimMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), have = st.wayCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  if (!wayValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  const group = pilgrims(s, pos, who), id = s.nextId++, lead = group.reduce((a, b) => (dist2(b.pos, pos) < dist2(a.pos, pos) ? b : a));
  const list = (st.waystones ??= []);
  list.push({ id, x: pos.x, y: pos.y, ax: lead.pos.x, ay: lead.pos.y, at: s.time, until: s.time + MARCH_MAX + m.stay, came: 0, back: 0, total: group.length });
  while (list.length > 2) list.shift();
  // 앞줄이 먼저 서도록 앞 열부터 자리를 나눠 준다
  const slots = formationSlots(pos, group), order = [...group].sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos) || a.uid - b.uid);
  keepInArea(slots, s.area, Math.max(...group.map((u) => u.radius)));
  slots.sort((a, b) => dist2(b, order[0].pos) - dist2(a, order[0].pos));
  order.forEach((u, i) => {
    u.targetUid = null; u.targetPointId = null;
    u.order = { type: 'move', pos: slots[i] };
    u.march = { id, at: s.time, x: slots[i].x, y: slots[i].y };
    keyedBuff(s, u, 'waMarch', MARCH_MAX, [{ stat: 'moveSpeed', op: 'mul', value: m.speed }]);
    addTakenBuff(s, u, 'waMarchGuard', MARCH_MAX, -m.guard);
  });
  if (have >= m.maxCharges) st.charge = 0;
  st.wayCharges = have - 1;
  st.wayTrips = (st.wayTrips ?? 0) + 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'stone', r: m.arrive, k: group.length });
  sound(s, 'ready', pos);
  return { ok: true };
}
function endMarch(s: BattleState, u: UnitState): void {
  u.march = undefined;
  u.buffs = u.buffs.filter((b) => b.key !== 'waMarch' && b.key !== 'waMarchGuard');
  renew(s, u);
}
function bless(s: BattleState, m: PilgrimMech, u: UnitState, stone: Stone | undefined, who: MechanicOwner): void {
  setSteps(s, m, u, maxStepsOf(s, m, who), who);
  u.steps!.restAt = s.time;
  heal(u, u.stats.maxHp * m.heal);
  if (stone) { stone.came++; stone.until = Math.min(stone.until, s.time + m.stay); }
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'bless', r: 40, k: 1, uid: u.uid });
  if (!stone || stone.came === 1) sound(s, 'upgrade', u.pos);
}

/** 고유 장치 한 틱 (mechanics, 충전을 올린 뒤) */
export function updatePilgrimage(s: BattleState, ctx: BattleCtx, m: PilgrimMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who), doc = waDocOf(s, who);
  if (st.charge >= 1 && (st.wayCharges ?? 0) < m.maxCharges) { st.wayCharges = (st.wayCharges ?? 0) + 1; st.charge = 0; }
  if (st.waystones?.length) st.waystones = st.waystones.filter((w) => w.until > s.time);
  const half = tickNow(s.time, 0.5, dt), walkers: UnitState[] = [];
  for (const u of troops(s, who)) {
    walk(s, m, u, dt, who);
    const r: March | undefined = u.march;
    if (!r) continue;
    const stone = st.waystones?.find((w) => w.id === r.id), o = u.order, close = dist2(u.pos, r) <= 26 ** 2 || (!!stone && dist2(u.pos, stone) <= m.arrive ** 2);
    if (close) { bless(s, m, u, stone, who); endMarch(s, u); u.order = { type: 'attackMove', pos: { x: r.x, y: r.y } }; continue; }
    // 다른 명령을 받았거나 너무 오래 걸리면 순례가 끝난다
    if (s.time - r.at > MARCH_MAX || (o.type !== 'move' && o.type !== 'idle') || (o.type === 'move' && (o.pos.x !== r.x || o.pos.y !== r.y))) { endMarch(s, u); continue; }
    if (o.type === 'idle') u.order = { type: 'move', pos: { x: r.x, y: r.y } };
    walkers.push(u);
    if (!doc && u.hp < u.stats.maxHp * WEARY.below) heal(u, u.stats.maxHp * WEARY.perSec * dt);
  }
  if (doc === 'song' && half && walkers.length) for (const e of foesOf(s)) if (walkers.some((u) => dist2(u.pos, e.pos) <= (SONG.radius + e.radius) ** 2)) {
    damageUnit(s, ctx, e, SONG.dps * 0.5, null, 5);
    if (!(e.slowFactor === 0 && e.slowUntil > s.time)) { e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, isBoss(e) ? 0.85 : SONG.slow); e.slowUntil = Math.max(e.slowUntil, s.time + 0.8); }
  }
  if (doc === 'back' && half) for (const w of st.waystones ?? []) {
    if (!w.came || w.back >= RETURN.max) continue;
    const u = troops(s, who).filter((q) => !q.march && q.stats.moveSpeed > 0 && q.hp < q.stats.maxHp * RETURN.below && dist2(q.pos, w) <= RETURN.reach ** 2 && dist2(q.pos, w) > NEAR ** 2).sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp || a.uid - b.uid)[0];
    if (!u) continue;
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'back', r: 40, k: 0 });
    const a = w.back * 1.7; w.back++;
    u.pos.x = w.x + Math.cos(a) * 46; u.pos.y = w.y + Math.sin(a) * 46; u.vel.x = 0; u.vel.y = 0; u.order = { type: 'idle' }; u.targetUid = null; holdHere(u);
    heal(u, u.stats.maxHp * RETURN.heal); addTakenBuff(s, u, 'waBack', RETURN.sec, -RETURN.guard);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'back', r: 40, k: 1, uid: u.uid });
  }
}

/* ───────────── 스킬 ───────────── */

/** 지팡이 내리치기: 커다란 순례 지팡이가 내리꽂힌다 */
export function staffFall(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'staffFall' }>, scale = 1): void {
  for (const f of foesOf(s)) if (dist2(f.pos, at) <= (e.radius + f.radius) ** 2) {
    damageUnit(s, ctx, f, e.damage * scale, null, 6);
    if (f.hp > 0 && !isBoss(f)) dazeUnit(s, f, e.stun);
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'staff', r: e.radius, k: 1 });
  addShake(s, 0.12); sound(s, 'slam', at);
}
/** 샘물: 자리를 만들어 둔다 (낫게 하는 일은 updateSprings) */
export function openSpring(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'spring' }>): void {
  (s.springs ??= []).push({ x: at.x, y: at.y, r: e.radius, at: s.time, until: s.time + e.duration, heal: e.heal, guard: e.guard });
  sound(s, 'wave', at);
}
/** 앞장서는 빛: 아군이 빨라지고 비아토르의 병력은 걸음을 얻는다 */
export function leadLight(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'leadLight' }>): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    keyedBuff(s, u, 'waLight', e.duration, [{ stat: 'moveSpeed', op: 'mul', value: e.speed }, { stat: 'attackCooldown', op: 'mul', value: -e.haste }]);
    const who = u.controller === 'player' || u.controller === 'allyAI' ? u.controller : null, m = who ? pilgrimMech(s, who) : null;
    if (m && who) { setSteps(s, m, u, stepsOf(u) + e.steps, who); u.steps!.restAt = s.time; }
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'light', r: e.radius, k: 1 });
  sound(s, 'ready', at);
}
/** 한 틱 (mechanics, 장치가 없어도): 샘물 · 걷는 사당 · 그림 정리 */
export function updateWays(s: BattleState, dt: number): void {
  if (s.springs?.length) {
    s.springs = s.springs.filter((p) => p.until > s.time);
    for (const p of s.springs) for (const u of alliesOf(s)) if (dist2(u.pos, p) <= (p.r + u.radius) ** 2) { heal(u, u.stats.maxHp * p.heal * dt); addTakenBuff(s, u, 'waSpring', 0.4, -p.guard); }
  }
  if (tickNow(s.time, 0.5, dt)) for (const u of s.units) {
    const g = u.side === 'player' && u.hp > 0 ? unitById.get(u.defId)?.shrineAura : undefined;
    if (g) for (const a of alliesOf(s)) if (a !== u && dist2(a.pos, u.pos) <= g.radius ** 2) heal(a, a.stats.maxHp * g.heal * 0.5);
  }
  if (s.wayFx?.length && s.time - s.wayFx[0].at > FX_LIFE) s.wayFx = s.wayFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 궁극기 끝없는 행렬 ───────────── */

/** 누른 곳을 지나는 길: 가장 가까운 내 병력 쪽에서 들어와 length 만큼 지나간다 */
export function startParade(s: BattleState, sp: Extract<UltSpecial, { kind: 'endlessParade' }>, pos: Vec2, who: MechanicOwner): void {
  const u = troops(s, who).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos))[0];
  const dx = u ? pos.x - u.pos.x : 1, dy = u ? pos.y - u.pos.y : 0, d = Math.hypot(dx, dy), ang = d > 20 ? Math.atan2(dy, dx) : 0, h = sp.length / 2;
  (s.ultRuns ??= []).push({ kind: 'endlessParade', who, x: pos.x - Math.cos(ang) * h, y: pos.y - Math.sin(ang) * h, ang, length: sp.length, start: s.time, until: s.time + sp.duration, next: s.time + PARADE.tick, dps: sp.dps, heal: sp.heal, hits: 0 });
  addShake(s, 0.08); sound(s, 'ult', pos);
}
/** 행렬의 앞이 어디까지 왔나 (길 처음부터의 거리) */
export const paradeHead = (r: ParadeRun, t: number): number => Math.min(1, (t - r.start) / 1.6) * r.length;
/** 길 위인가: 들어온 데까지, 양쪽 PARADE.width */
export function onRoad(r: ParadeRun, t: number, at: Vec2, pad = 0): boolean {
  const dx = at.x - r.x, dy = at.y - r.y, along = dx * Math.cos(r.ang) + dy * Math.sin(r.ang), side = Math.abs(-dx * Math.sin(r.ang) + dy * Math.cos(r.ang));
  return along >= -pad && along <= paradeHead(r, t) + pad && side <= PARADE.width + pad;
}
export function stepParade(s: BattleState, ctx: BattleCtx, r: ParadeRun): boolean {
  if (s.time + 1e-6 >= r.next) {
    r.next += PARADE.tick;
    const m = pilgrimMech(s, r.who);
    for (const e of foesOf(s)) if (onRoad(r, s.time, e.pos, e.radius)) {
      damageUnit(s, ctx, e, r.dps * PARADE.tick * (isBoss(e) ? PARADE.boss : 1), null, 8); r.hits++;
      if (!(e.slowFactor === 0 && e.slowUntil > s.time)) { e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, isBoss(e) ? 0.8 : 0.45); e.slowUntil = Math.max(e.slowUntil, s.time + 0.8); }
    }
    for (const u of alliesOf(s)) if (onRoad(r, s.time, u.pos, u.radius)) {
      heal(u, u.stats.maxHp * r.heal * PARADE.tick);
      if (m && u.controller === r.who) { setSteps(s, m, u, stepsOf(u) + PARADE.steps, r.who); u.steps!.restAt = s.time; }
    }
    if (r.hits && s.time - r.start < 2) emit(s, 'spark', { x: r.x + Math.cos(r.ang) * paradeHead(r, s.time), y: r.y + Math.sin(r.ang) * paradeHead(r, s.time) }, '#fff0c8', { count: 3, speed: 60, life: 0.5, size: 2.5 });
  }
  return s.time < r.until;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 싸움이 없는 무리를 가장 가까운 적 앞까지 데려간다 */
export function planPilgrimage(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = pilgrimMech(s, who);
  if (!m || wayCharges(s, who) < 1) return false;
  const mine = troops(s, who).filter((u) => u.stats.moveSpeed > 0);
  if (mine.length < 4) return false;
  const c = { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
  const lead = [...mine].sort((a, b) => dist2(a.pos, c) - dist2(b.pos, c) || a.uid - b.uid)[0];
  const foe = foesOf(s).sort((a, b) => dist2(a.pos, lead.pos) - dist2(b.pos, lead.pos) || a.uid - b.uid)[0];
  if (!foe) return false;
  const d = Math.sqrt(dist2(foe.pos, lead.pos));
  if (d < 420 || d > m.maxDistance + 200) return false;
  const k = (d - 230) / d, to = { x: lead.pos.x + (foe.pos.x - lead.pos.x) * k, y: lead.pos.y + (foe.pos.y - lead.pos.y) * k };
  return nearFriendly(s, ctx, to, m.maxDistance, who) && startPilgrimage(s, ctx, to, who).ok;
}
