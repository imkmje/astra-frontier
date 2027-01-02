/**
 * 7.0 플루비아 (물결족, 그릇에 담긴 바다).
 * - 기원 특성 「흘러듦」(inflow): 병력이 쓰러지면 곁(160)에서 가장 다친 아군에게 쓰러진 병력 최대 체력의 일부가 흘러든다.
 * - 고유 장치 「나눠 담기」(pour): 누른 곳의 같은 병력 셋을 큰 몸 하나로 합치거나, 큰 몸 하나를 셋으로 나눈다.
 *   큰 몸은 체력이 셋의 합, 공격력이 합의 90%이고 여럿을 함께 친다. 병력 수는 담긴 수만큼 센다(합쳐도 자리가 남지 않는다).
 * - 교리 (패시브 「가득 찬 그릇」 대신): 큰 물(great: 다섯) · 잔물결(ripple: 나누면 하나가 잠깐 더) · 스며듦(seep: 둘레의 적에게 피해).
 * - 스킬: 물벼락(waterFall) · 얕은 여울(shallows) · 넘치는 잔(brimming). 궁극기 「하나의 바다」(oneSea).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { damageArea, dist2, knockBack, type BattleCtx } from './combat';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { vanish } from './gone';
import { mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import { ULT_BOSS_MUL } from './ultPower';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, PourFx, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type PourMech = Extract<CommanderMechanic, { type: 'pour' }>;
type SeaRun = Extract<UltRun, { kind: 'oneSea' }>;

/** 작은 몸 → 큰 몸 */
export const BIG_OF: Record<string, string> = { pl_cup: 'pl_cupBig', pl_jar: 'pl_jarBig' };
const SMALL_OF: Record<string, string> = { pl_cupBig: 'pl_cup', pl_jarBig: 'pl_jar' };
export const SEA = 'pl_sea';
/** 큰 몸 하나에 담기는 수 (큰 몸의 수치는 이 수를 기준으로 적혀 있다) */
export const MERGE = 3;
/** 합칠 때 둘레에서 모으는 거리 · 나눈 뒤 빨라지는 시간과 정도 · 패시브 회복 */
export const GATHER = 220, HASTE = { sec: 3, speed: 0.4 }, FULL = 0.15;
export const INFLOW_RANGE = 160;
/** 교리 */
export const GREAT = { count: 5, attack: 1 };
export const RIPPLE = { life: 12 };
export const SEEP = { radius: 120, damage: 90 };
const POURED = 'plPoured', FOREVER = 1e9;
/** 하나의 바다: 세 초마다 밀려가는 물결 */
const SURGE = { every: 3, damage: 0.6, push: 46 };

export type PlDoc = 'great' | 'ripple' | 'seep';
const DOC_OF: Record<string, PlDoc> = { pl_docGreat: 'great', pl_docRipple: 'ripple', pl_docSeep: 'seep' };
export const plDocOf = (s: BattleState, who: MechanicOwner): PlDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'pluvia' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function pourMech(s: BattleState, who: MechanicOwner): PourMech | null { const m = mechanicOf(s, who); return m?.type === 'pour' ? m : null; }
function push(s: BattleState, f: PourFx): void { const l = (s.pourFx ??= []); l.push(f); if (l.length > 120) l.shift(); }
const structure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');
export const isBig = (u: UnitState): boolean => SMALL_OF[u.defId] !== undefined;
/** 이 몸에 담긴 병력 수 */
export const poured = (u: UnitState): number => isBig(u) ? u.poured ?? MERGE : 1;
/** 합친 몸과 바다에 녹은 병력이 더 차지하는 자리 (병력 상한) */
export function pourExtra(s: BattleState): number {
  let n = 0; for (const u of s.units) if (u.controller === 'player' && u.hp > 0 && isBig(u)) n += poured(u) - 1;
  for (const r of s.ultRuns ?? []) if (r.kind === 'oneSea' && r.who === 'player') n += r.held.reduce((a, h) => a + h.n, 0) - 1;
  return Math.max(0, n);
}
/** 바다에 녹아 있는 이 병종의 수 (동시에 둘 수 있는 수를 셀 때) */
export const meltedOf = (s: BattleState, unitId: string): number =>
  (s.ultRuns ?? []).reduce((a, r) => r.kind === 'oneSea' && r.who === 'player' ? a + r.held.filter((h) => h.defId === unitId).length : a, 0);

/* ───────────── 기원 특성: 흘러듦 ───────────── */

/** combat.killUnit 이 부른다: 쓰러진 병력의 물이 곁에서 가장 다친 아군에게 간다 */
export function inflowOnFall(s: BattleState, u: UnitState): UnitState | null {
  const k = u.stats.inflow ?? 0; if (!k || u.echo || u.expireAt !== undefined || u.defId === SEA) return null;
  let best: UnitState | null = null, low = 0.999;
  for (const a of s.units) {
    if (a === u || a.side !== u.side || a.hp <= 0 || a.riftHeld || structure(a) || dist2(a.pos, u.pos) > (INFLOW_RANGE + a.radius) ** 2) continue;
    const r = a.hp / a.stats.maxHp; if (r < low) { low = r; best = a; }
  }
  push(s, { kind: 'inflow', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, ...(best ? { tx: best.pos.x, ty: best.pos.y, uid: best.uid } : {}) });
  if (best) best.hp = Math.min(best.stats.maxHp, best.hp + u.stats.maxHp * k);
  return best;
}

/* ───────────── 나눠 담기 ───────────── */

export type PourFail = 'none' | 'charge' | 'noTarget' | 'few';
const needOf = (s: BattleState, who: MechanicOwner): number => plDocOf(s, who) === 'great' ? GREAT.count : MERGE;
const mergeable = (u: UnitState, who: MechanicOwner): boolean => u.controller === who && u.hp > 0 && !u.riftHeld && !u.echo && u.expireAt === undefined;
/** 지금 누르면 무슨 일이 일어나는가: 가장 가까운 것이 큰 몸이면 나누고, 작은 몸이면 같은 것끼리 합친다 */
export function pourPlan(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: false; reason: PourFail; have?: number } | { ok: true; act: 'merge' | 'split'; units: UnitState[] } {
  const m = pourMech(s, who); if (!m) return { ok: false, reason: 'none' };
  const near = s.units.filter((u) => mergeable(u, who) && (BIG_OF[u.defId] || isBig(u)) && dist2(u.pos, pos) <= (m.pick + u.radius) ** 2).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos) || a.uid - b.uid);
  if (!near.length) return { ok: false, reason: 'noTarget' };
  const ready = mstate(s, who).charge >= 1, need = needOf(s, who);
  if (isBig(near[0])) return ready ? { ok: true, act: 'split', units: [near[0]] } : { ok: false, reason: 'charge' };
  // 누른 것이 모자라면 다음으로 가까운 종류를 본다
  let have = 0;
  for (const lead of near) {
    if (isBig(lead)) { if (ready) return { ok: true, act: 'split', units: [lead] }; continue; }
    const same = s.units.filter((u) => u.defId === lead.defId && mergeable(u, who) && dist2(u.pos, lead.pos) <= GATHER * GATHER).sort((a, b) => dist2(a.pos, lead.pos) - dist2(b.pos, lead.pos) || a.uid - b.uid);
    have = Math.max(have, same.length);
    if (same.length >= need) return ready ? { ok: true, act: 'merge', units: same.slice(0, need) } : { ok: false, reason: 'charge' };
  }
  return { ok: false, reason: 'few', have };
}
export const pourValid = (s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean => pourPlan(s, pos, who).ok;

/** 담긴 수에 맞추어 큰 몸의 체력과 공격력을 매긴다 */
function fit(s: BattleState, u: UnitState, who: MechanicOwner): void {
  const n = poured(u), k = n / MERGE - 1, atk = plDocOf(s, who) === 'great' ? n / MERGE * GREAT.attack / 0.9 - 1 : k, mods: StatModifier[] = [];
  if (k) mods.push({ stat: 'maxHp', op: 'mul', value: k }); if (atk) mods.push({ stat: 'attackDamage', op: 'mul', value: atk });
  if (mods.length) { u.buffs.push({ key: POURED, until: FOREVER, modifiers: mods }); const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time); }
  u.radius = (unitById.get(u.defId)?.visual.size ?? u.radius) * (n > MERGE ? 1.15 : 1);
}
const healOf = (s: BattleState, who: MechanicOwner): number => plDocOf(s, who) ? 0 : FULL;
function seep(s: BattleState, ctx: BattleCtx, at: Vec2, who: MechanicOwner): void {
  if (plDocOf(s, who) !== 'seep') return;
  damageArea(s, ctx, 'player', at, SEEP.radius, SEEP.damage, 1, null); push(s, { kind: 'seep', x: at.x, y: at.y, at: s.time, r: SEEP.radius });
}
export function mergeUnits(s: BattleState, ctx: BattleCtx, units: UnitState[], who: MechanicOwner): UnitState | null {
  const lead = units[0], big = BIG_OF[lead.defId]; if (!big) return null;
  const sum = units.reduce((a, u) => a + u.hp, 0) / units.reduce((a, u) => a + u.stats.maxHp, 0);
  const u = spawnUnit(s, big, 'player', who, { ...lead.pos }, lead.order); if (!u) return null;
  u.poured = units.length; u.pouredAt = s.time; u.facing = lead.facing; u.turretAngle = lead.turretAngle; fit(s, u, who);
  u.hp = Math.max(1, Math.min(u.stats.maxHp, u.stats.maxHp * (sum + healOf(s, who)))); u.targetUid = lead.targetUid;
  for (const o of units) { if (o !== lead) push(s, { kind: 'flow', x: o.pos.x, y: o.pos.y, at: s.time, r: o.radius, tx: lead.pos.x, ty: lead.pos.y, uid: u.uid }); vanish(s, o); } // 쓰러진 것이 아니라 합쳐진 것 (손실 규칙도 특성도 없다)
  push(s, { kind: 'merge', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid }); sound(s, 'shotJet', u.pos); sound(s, 'suitShift', u.pos); seep(s, ctx, u.pos, who); return u;
}
export function splitUnit(s: BattleState, ctx: BattleCtx, b: UnitState, who: MechanicOwner): UnitState[] {
  const small = SMALL_OF[b.defId]; if (!small) return [];
  const n = poured(b), more = plDocOf(s, who) === 'ripple' ? 1 : 0, hp = Math.min(1, b.hp / b.stats.maxHp + healOf(s, who)), out: UnitState[] = [];
  for (let i = 0; i < n + more; i++) {
    const a = b.facing + (i + 0.5) / (n + more) * Math.PI * 2, d = b.radius + 12, p = { x: b.pos.x + Math.cos(a) * d, y: b.pos.y + Math.sin(a) * d };
    const u = spawnUnit(s, small, 'player', who, p, b.order); if (!u) continue;
    u.hp = Math.max(1, u.stats.maxHp * hp); u.facing = b.facing; u.turretAngle = b.turretAngle; u.targetUid = b.targetUid; u.pouredAt = s.time;
    if (i >= n) u.expireAt = s.time + RIPPLE.life;
    keyedBuff(s, u, 'plHaste', HASTE.sec, [{ stat: 'moveSpeed', op: 'mul', value: HASTE.speed }]); out.push(u);
    push(s, { kind: 'flow', x: b.pos.x, y: b.pos.y, at: s.time, r: u.radius, tx: p.x, ty: p.y, uid: u.uid });
  }
  vanish(s, b); push(s, { kind: 'split', x: b.pos.x, y: b.pos.y, at: s.time, r: b.radius }); sound(s, 'shotJet', b.pos); seep(s, ctx, b.pos, who); return out;
}
export function usePour(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: PourFail } {
  const p = pourPlan(s, pos, who), st = mstate(s, who); if (!p.ok) return { ok: false, reason: p.reason };
  if (p.act === 'merge') mergeUnits(s, ctx, p.units, who); else splitUnit(s, ctx, p.units[0], who);
  st.charge = 0; if (who === 'player') st.uses = (st.uses ?? 0) + 1; return { ok: true };
}

/* ───────────── 스킬 ───────────── */

/** 물벼락: 떨어진 물이 둘레로 밀어낸다 */
export function waterFall(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'waterFall' }>): void {
  damageArea(s, ctx, fx.side, fx.pos, e.radius, e.damage * fx.scale, 0.8, null);
  for (const u of s.units) if (u.side !== fx.side && u.hp > 0 && dist2(u.pos, fx.pos) <= (e.radius + u.radius) ** 2) knockBack(s, ctx, u, fx.pos, e.push);
  push(s, { kind: 'fall', x: fx.pos.x, y: fx.pos.y, at: s.time, r: e.radius }); addShake(s, 0.18); sound(s, 'shotJet', fx.pos); sound(s, 'boomSmall', fx.pos);
}
/** 얕은 여울: 땅에 얕은 물이 고인다. 적은 느려지고 아군은 낫는다 */
export function shallows(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'shallows' }>): void {
  (s.shoals ??= []).push({ x: at.x, y: at.y, r: e.radius, at: s.time, until: s.time + e.sec, slow: e.slow, heal: e.heal }); sound(s, 'shotJet', at);
}
function stepShoals(s: BattleState, dt: number): void {
  if (!s.shoals) return;
  for (const p of s.shoals) for (const u of s.units) {
    if (u.hp <= 0 || dist2(u.pos, p) > (p.r + u.radius) ** 2) continue;
    if (u.side === 'enemy') keyedBuff(s, u, 'plShoal', 0.3, [{ stat: 'moveSpeed', op: 'mul', value: -p.slow }]);
    else if (!structure(u)) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * p.heal * dt);
  }
  s.shoals = s.shoals.filter((p) => s.time < p.until); if (!s.shoals.length) s.shoals = undefined;
}
/** 넘치는 잔: 큰 몸은 보호막, 작은 몸은 공격이 빨라진다. 덩치로 나누므로 다른 사령관의 병력에게도 듣는다 */
export const BULKY = 15;
export const bulky = (u: UnitState): boolean => isBig(u) || u.defId === SEA || (unitById.get(u.defId)?.visual.size ?? 0) >= BULKY;
export function brimming(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'brimming' }>): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || structure(u) || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue; n++;
    if (bulky(u)) { const v = u.stats.maxHp * e.shield; if (!u.buffs.some((b) => b.key === 'plBrim')) { keyedBuff(s, u, 'plBrim', e.sec, [{ stat: 'maxShield', op: 'add', value: v }]); u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + v); } }
    else keyedBuff(s, u, 'plQuick', e.sec, [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + e.speed) - 1 }]);
    u.brimUntil = s.time + e.sec;
  }
  push(s, { kind: 'brim', x: at.x, y: at.y, at: s.time, r: e.radius }); sound(s, 'ready', at); return n;
}

/* ───────────── 궁극기 하나의 바다 ───────────── */

export function startSea(s: BattleState, sp: Extract<UltSpecial, { kind: 'oneSea' }>, at: Vec2, who: MechanicOwner): void {
  const mine = s.units.filter((u) => mergeable(u, who) && !structure(u) && u.stats.moveSpeed > 0 && !unitById.get(u.defId)?.tags.includes('hero') && dist2(u.pos, at) <= (sp.radius + u.radius) ** 2).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at) || a.uid - b.uid);
  const u = spawnUnit(s, SEA, 'player', who, { ...at }, mine[0]?.order ?? { type: 'idle' }); if (!u) return;
  const cd = u.stats.attackCooldown, maxHp = mine.reduce((a, o) => a + o.stats.maxHp, 0), hp = mine.reduce((a, o) => a + o.hp, 0), atk = mine.reduce((a, o) => a + o.stats.attackDamage * cd / Math.max(0.2, o.stats.attackCooldown), 0);
  const base = u.stats.maxHp; u.buffs.push({ key: 'plSea', until: FOREVER, modifiers: [{ stat: 'maxHp', op: 'add', value: maxHp }, { stat: 'attackDamage', op: 'add', value: atk * sp.attack }] });
  const def = unitById.get(SEA); if (def) refreshUnitStats(u, def, s.modifiers[who], s.time);
  u.hp = u.stats.maxHp * (maxHp > 0 ? (hp + base) / (maxHp + base) : 1); u.pouredAt = s.time; if (mine[0]) { u.facing = mine[0].facing; u.turretAngle = mine[0].turretAngle; }
  for (const o of mine) { push(s, { kind: 'flow', x: o.pos.x, y: o.pos.y, at: s.time, r: o.radius, tx: at.x, ty: at.y, uid: u.uid }); }
  (s.ultRuns ??= []).push({ kind: 'oneSea', who, uid: u.uid, x: at.x, y: at.y, start: s.time, until: s.time + sp.sec, least: sp.least, left: 1, next: s.time + SURGE.every,
    held: mine.map((o) => ({ defId: o.defId, n: poured(o), order: o.order })) });
  for (const o of mine) vanish(s, o); // 쓰러진 것이 아니라 바다에 녹은 것
  push(s, { kind: 'sea', x: at.x, y: at.y, at: s.time, r: sp.radius, uid: u.uid }); addShake(s, 0.3); sound(s, 'ult', at);
}
export function stepSea(s: BattleState, ctx: BattleCtx, r: SeaRun): boolean {
  const u = s.units.find((x) => x.uid === r.uid);
  if (u && u.hp > 0) { r.x = u.pos.x; r.y = u.pos.y; r.left = u.hp / u.stats.maxHp; }
  if (u && u.hp > 0 && s.time < r.until) {
    if (s.time < r.next) return true;
    const R = 170, near = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, u.pos) <= (R + e.radius) ** 2); if (!near.length) return true;
    r.next = s.time + SURGE.every; damageArea(s, ctx, 'player', u.pos, R, u.stats.attackDamage * SURGE.damage, 1, u.uid, 0, ULT_BOSS_MUL);
    for (const e of near) if (e.hp > 0) knockBack(s, ctx, e, u.pos, SURGE.push);
    push(s, { kind: 'surge', x: u.pos.x, y: u.pos.y, at: s.time, r: R }); addShake(s, 0.14); sound(s, 'shotJet', u.pos); return true;
  }
  // 남은 체력을 똑같이 나눠 갖고 돌아온다
  const left = Math.max(r.least, u && u.hp > 0 ? r.left : 0), at = { x: r.x, y: r.y }; if (u) vanish(s, u);
  r.held.forEach((h, i) => {
    const ring = Math.floor(i / 8), a = i * 2.4, d = 34 + ring * 34 + (i % 8) * 4, o = spawnUnit(s, h.defId, 'player', r.who, { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d }, h.order); if (!o) return;
    if (isBig(o)) { o.poured = h.n; fit(s, o, r.who); } o.hp = Math.max(1, o.stats.maxHp * left); o.pouredAt = s.time;
    push(s, { kind: 'flow', x: at.x, y: at.y, at: s.time, r: o.radius, tx: o.pos.x, ty: o.pos.y, uid: o.uid });
  });
  push(s, { kind: 'ebb', x: at.x, y: at.y, at: s.time, r: 190 }); addShake(s, 0.2); sound(s, 'shotJet', at); return false;
}

/* ───────────── 틱 · 정리 ───────────── */

export function prunePour(s: BattleState, dt: number): void {
  stepShoals(s, dt);
  if (s.pourFx) { s.pourFx = s.pourFx.filter((f) => s.time - f.at < 2.4); if (!s.pourFx.length) s.pourFx = undefined; }
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 싸움이 붙으면 같은 것끼리 합치고, 크게 다친 큰 몸은 나누어 흩는다 */
export function planPour(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = pourMech(s, who); if (!m || mstate(s, who).charge < 1) return false;
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0), close = (u: UnitState, r: number) => foes.some((e) => dist2(e.pos, u.pos) < r * r);
  const hurt = s.units.find((u) => isBig(u) && mergeable(u, who) && u.hp < u.stats.maxHp * 0.3 && close(u, 320)); if (hurt) return usePour(s, ctx, hurt.pos, who).ok;
  for (const id of ['pl_cup', 'pl_jar']) for (const u of s.units) {
    if (u.defId !== id || !mergeable(u, who) || !close(u, 380)) continue;
    const p = pourPlan(s, u.pos, who); if (p.ok && p.act === 'merge' && p.units[0] === u) return usePour(s, ctx, u.pos, who).ok;
  }
  return false;
}
