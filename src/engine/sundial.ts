/**
 * 5.105 메리디아 (항성 · 해시계지기).
 * - 고유 장치 「해시계」(sundial): recharge 초마다 볕이 하나, maxCharges 개까지.
 *    · 해시계가 없거나, 해시계 밖의 땅을 누르면 → 그 자리에 해시계를 세운다 (하나뿐이라 옮겨진다)
 *    · 해시계 안(reach)을 누르면 → 바늘이 그쪽을 향해 멈춘다 (「정오」: noon 초 동안, 빛이 NOON_MUL 배)
 *   바늘은 turn 초에 한 바퀴를 돈다. 바늘 앞(half 각도)이 볕이다: 적은 타고, 아군은 공격이 빨라진다.
 * - 패시브 「정각의 종」: 바늘이 한 바퀴를 돌 때마다 해시계 안의 아군이 낫고 적이 다친다.
 * - 교리 (패시브 대신): 두 바늘 · 그늘 · 멈춘 해.
 * - 스킬: 한낮 · 태엽 감기 · 차양. 궁극기 「열두 번의 정오」.
 * 각도: x축 오른쪽이 0, 커질수록 시계 방향 (화면이 아래로 y). 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { addTakenBuff, keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type DialMech = Extract<CommanderMechanic, { type: 'sundial' }>;
type Dial = NonNullable<MechanicState['dial']>;
type HoursRun = Extract<UltRun, { kind: 'twelveNoons' }>;

export const SUN = '#ffd27a';
export const NOON_MUL = 1.5;
/** 볕 안 아군: 공격 간격 · 볕을 벗어난 뒤 남는 시간 */
export const WARM = { cooldown: -0.2, linger: 3 };
export const BOSS_BURN = 0.6;
/** 정각의 종 */
export const CHIME = { heal: 0.06, damage: 80 };
/** 두 바늘: 바늘 하나의 세기 */
export const TWIN = 0.75;
/** 그늘: 바늘 반대쪽 각도(반) · 아군이 받는 피해 · 적 이동 */
export const SHADE = { half: Math.PI / 3, taken: -0.25, slow: 0.7 };
/** 멈춘 해: 한곳을 비출수록 초당 +, 최대 */
export const STILL = { per: 0.06, max: 0.6 };
const TICK = 0.25;
const FX_LIFE = 3;
const TAU = Math.PI * 2;

export type MdDoc = 'twin' | 'shade' | 'still';
const DOC_OF: Record<string, MdDoc> = { md_docTwin: 'twin', md_docShade: 'shade', md_docStill: 'still' };
export const mdDocOf = (s: BattleState, who: MechanicOwner): MdDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'meridia' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function dialMech(s: BattleState, who: MechanicOwner): DialMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'sundial' ? m : null;
}
export const dialCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).dialCharges ?? 0;
export const dialOf = (s: BattleState, who: MechanicOwner = 'player'): Dial | null => mstate(s, who).dial ?? null;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const tickNow = (s: BattleState, every: number, dt: number): boolean => Math.floor(s.time / every) !== Math.floor((s.time - dt) / every);
function pushFx(s: BattleState, f: NonNullable<BattleState['dialFx']>[number]): void {
  const list = (s.dialFx ??= []);
  list.push(f);
  if (list.length > 64) list.shift();
}
/** 두 각의 차이 (0~π) */
export const angleGap = (a: number, b: number): number => { const d = Math.abs(a - b) % TAU; return d > Math.PI ? TAU - d : d; };

/* ───────────── 볕과 그늘 ───────────── */

/** at 이 (cx,cy) 에서 ang 쪽 부채꼴 안인가. 한가운데 가까이는 언제나 안이다 */
function inWedge(cx: number, cy: number, reach: number, ang: number, half: number, at: Vec2, pad: number): boolean {
  const dx = at.x - cx, dy = at.y - cy, d = Math.hypot(dx, dy);
  if (d > reach + pad) return false;
  if (d <= pad + 12) return true;
  return angleGap(Math.atan2(dy, dx), ang) <= half + Math.asin(Math.min(1, (pad * 0.7) / d));
}
/** 지금 바늘이 향한 쪽들 */
export const handsOf = (s: BattleState, d: Dial, who: MechanicOwner): number[] => (mdDocOf(s, who) === 'twin' ? [d.ang, d.ang + Math.PI] : [d.ang]);
/** 이 해시계의 볕 안인가 */
export const litBy = (s: BattleState, d: Dial, who: MechanicOwner, at: Vec2, pad = 0): boolean => handsOf(s, d, who).some((a) => inWedge(d.x, d.y, d.reach, a, d.half, at, pad));
/** 어느 볕이든 안인가 (해시계 · 걷는 해바늘 둘레) */
export function inLight(s: BattleState, at: Vec2, pad = 0): boolean {
  for (const who of ['player', 'allyAI'] as const) { const d = who === 'player' || s.ally ? dialOf(s, who) : null; if (d && litBy(s, d, who, at, pad)) return true; }
  return s.units.some((u) => { const g = u.side === 'player' && u.hp > 0 ? unitById.get(u.defId)?.sunGlow : undefined; return !!g && dist2(u.pos, at) <= (g.radius + pad) ** 2; });
}
/** 바늘의 세기 */
export function dialPower(s: BattleState, d: Dial, who: MechanicOwner): number {
  const doc = mdDocOf(s, who);
  const k = doc === 'twin' ? TWIN : doc === 'still' ? 1 + Math.min(STILL.max, STILL.per * (s.time - d.since)) : 1;
  return k * (d.noonUntil > s.time ? NOON_MUL : 1);
}
/** combat: 볕 안의 적을 더 아프게 치는 병력 (볕살 사수) */
export function sunBonus(s: BattleState, attackerUid: number, u: UnitState): number {
  const by = s.units.find((x) => x.uid === attackerUid), k = by ? unitById.get(by.defId)?.sunBonus ?? 0 : 0;
  return k > 0 && inLight(s, u.pos, u.radius) ? 1 + k : 1;
}

/* ───────────── 해시계 ───────────── */

const inMap = (ctx: BattleCtx, p: Vec2): boolean => p.x >= 0 && p.y >= 0 && p.x <= ctx.mission.map.width && p.y <= ctx.mission.map.height;
/** 이 자리를 누르면: 바늘을 돌리는가(aim), 세우는가(raise), 안 되는가(null) */
export function dialTap(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): 'aim' | 'raise' | null {
  const m = dialMech(s, who);
  if (!m || !inMap(ctx, pos)) return null;
  const d = dialOf(s, who);
  if (d && dist2(d, pos) <= d.reach * d.reach) return 'aim';
  return nearFriendly(s, ctx, pos, m.maxDistance, who) ? 'raise' : null;
}
export const dialValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean => dialCharges(s, who) >= 1 && dialTap(s, ctx, pos, who) !== null;

export function touchDial(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = dialMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), have = st.dialCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  const tap = dialTap(s, ctx, pos, who);
  if (!tap) return { ok: false, reason: 'noTarget' };
  s.dialOn = true;
  if (tap === 'aim') {
    const d = st.dial!;
    d.ang = Math.atan2(pos.y - d.y, pos.x - d.x);
    d.since = s.time;
    d.noonUntil = s.time + m.noon;
    st.dialNoons = (st.dialNoons ?? 0) + 1;
    pushFx(s, { x: d.x, y: d.y, at: s.time, kind: 'noon', r: d.reach, ang: d.ang });
    addShake(s, 0.03);
  } else {
    // 처음 바늘은 가장 가까운 적 쪽 (없으면 병력에게서 멀어지는 쪽)
    const e = foesOf(s).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos))[0], u = troops(s, who).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos))[0];
    const ang = e && dist2(e.pos, pos) < 500 * 500 ? Math.atan2(e.pos.y - pos.y, e.pos.x - pos.x) : u ? Math.atan2(pos.y - u.pos.y, pos.x - u.pos.x) : 0;
    st.dial = { x: pos.x, y: pos.y, reach: m.reach, half: m.half, ang, born: s.time, since: s.time, noonUntil: 0, swept: 0, windUntil: 0, windMul: 1 };
    pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'raise', r: m.reach, ang });
  }
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.dialCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'suitShift', pos);
  return { ok: true };
}

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateDial(s: BattleState, ctx: BattleCtx, m: DialMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  let n = st.dialCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < m.maxCharges) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= m.maxCharges) { n = m.maxCharges; st.charge = 1; }
  st.dialCharges = n;
  const d = st.dial;
  if (!d) return;
  s.dialOn = true;
  const doc = mdDocOf(s, who);
  if (doc !== 'still' && s.time >= d.noonUntil) {
    const step = (TAU / m.turn) * dt * (s.time < d.windUntil ? d.windMul : 1);
    d.ang = (d.ang + step) % TAU;
    d.swept += step;
    if (d.swept >= TAU) { d.swept -= TAU; if (doc === null) chime(s, ctx, d); }
  }
  if (!tickNow(s, TICK, dt)) return;
  const k = dialPower(s, d, who);
  for (const e of foesOf(s)) {
    if (dist2(e.pos, d) > (d.reach + e.radius) ** 2) continue;
    if (litBy(s, d, who, e.pos, e.radius)) {
      damageUnit(s, ctx, e, m.burn * TICK * k * (isBoss(e) ? BOSS_BURN : 1), null, 6);
      if (tickNow(s, 0.5, dt)) emit(s, 'spark', e.pos, SUN, { count: 2, speed: 46, life: 0.4, size: 2 });
    } else if (doc === 'shade' && inWedge(d.x, d.y, d.reach, d.ang + Math.PI, SHADE.half, e.pos, e.radius) && !(s.time < e.slowUntil && e.slowFactor <= SHADE.slow)) { e.slowFactor = SHADE.slow; e.slowUntil = s.time + 0.4; }
  }
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, d) > (d.reach + u.radius) ** 2) continue;
    if (litBy(s, d, who, u.pos, u.radius)) keyedBuff(s, u, 'mdWarm', WARM.linger, [{ stat: 'attackCooldown', op: 'mul', value: WARM.cooldown }]);
    if (doc === 'shade' && inWedge(d.x, d.y, d.reach, d.ang + Math.PI, SHADE.half, u.pos, u.radius)) addTakenBuff(s, u, 'mdShade', 0.6, SHADE.taken);
  }
}
/** 정각의 종: 한 바퀴 */
function chime(s: BattleState, ctx: BattleCtx, d: Dial): void {
  for (const u of alliesOf(s)) if (dist2(u.pos, d) <= (d.reach + u.radius) ** 2) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * CHIME.heal);
  for (const e of foesOf(s)) if (dist2(e.pos, d) <= (d.reach + e.radius) ** 2) damageUnit(s, ctx, e, CHIME.damage * (isBoss(e) ? BOSS_BURN : 1), null, 6);
  pushFx(s, { x: d.x, y: d.y, at: s.time, kind: 'chime', r: d.reach, ang: d.ang });
  sound(s, 'boomSmall', d);
}
/** 매 틱, 누구의 것이든 한 번: 걷는 해바늘 둘레의 볕 + 그림 정리 */
export function updateSunlight(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (tickNow(s, TICK, dt)) for (const u of [...s.units]) {
    const g = u.side === 'player' && u.hp > 0 ? unitById.get(u.defId)?.sunGlow : undefined;
    if (g) for (const e of foesOf(s)) if (dist2(e.pos, u.pos) <= (g.radius + e.radius) ** 2) damageUnit(s, ctx, e, g.dps * TICK * (isBoss(e) ? BOSS_BURN : 1), null, 6);
  }
  if (s.dialFx?.length && s.time - s.dialFx[0].at > FX_LIFE) s.dialFx = s.dialFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

/** 한낮: 볕 안에 있던 적은 inLight 배 */
export function noonFlare(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'noonFlare' }>, scale = 1): void {
  for (const f of foesOf(s)) if (dist2(f.pos, at) <= (e.radius + f.radius) ** 2) damageUnit(s, ctx, f, e.damage * scale * (inLight(s, f.pos, f.radius) ? e.inLight : 1), null, 6);
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'flare', r: e.radius, ang: 0 });
  s.dialOn = true;
  addShake(s, 0.08);
  sound(s, 'boomSmall', at);
}
/** 태엽 감기: 바늘이 mul 배로 돈다 (멈춘 해 교리에서는 볕이 곧바로 가장 세진다) */
export function windDial(s: BattleState, who: MechanicOwner, mul: number, sec: number): boolean {
  const d = dialOf(s, who);
  if (!d) return false;
  d.windUntil = s.time + sec; d.windMul = mul;
  if (d.noonUntil > s.time) d.noonUntil = s.time;
  if (mdDocOf(s, who) === 'still') { d.since = s.time - STILL.max / STILL.per; d.noonUntil = s.time + sec; }
  pushFx(s, { x: d.x, y: d.y, at: s.time, kind: 'wind', r: d.reach, ang: d.ang });
  sound(s, 'suitShift', d);
  return true;
}
/** 차양: 회복 + 받는 피해 감소 */
export function awning(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'awning' }>, scale = 1): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal * scale);
    addTakenBuff(s, u, 'mdAwning', e.duration, -e.guard);
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'awning', r: e.radius, ang: 0 });
  s.dialOn = true;
  sound(s, 'suitShift', at);
}

/* ───────────── 궁극기 열두 번의 정오 ───────────── */

export const HOUR_HALF = Math.PI / 6;
/** h 시(0~11)의 방향: 12시가 위 */
export const hourAngle = (h: number): number => -Math.PI / 2 + (h * Math.PI) / 6;
export function startHours(s: BattleState, sp: Extract<UltSpecial, { kind: 'twelveNoons' }>, pos: Vec2, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'twelveNoons', who, x: pos.x, y: pos.y, start: s.time, until: s.time + 0.8 + 12 * sp.every + 0.6, next: s.time + 0.8, every: sp.every, hour: 0, reach: sp.reach, damage: sp.damage, last: sp.last, bossMul: sp.bossMul });
  s.dialOn = true;
  sound(s, 'boomBig', pos);
}
/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepHours(s: BattleState, ctx: BattleCtx, r: HoursRun): boolean {
  for (const u of alliesOf(s)) if (dist2(u.pos, r) <= r.reach * r.reach) keyedBuff(s, u, 'mdWarm', WARM.linger, [{ stat: 'attackCooldown', op: 'mul', value: WARM.cooldown }]);
  if (r.hour < 12 && s.time >= r.next) {
    r.next += r.every;
    const a = hourAngle(r.hour);
    for (const e of foesOf(s)) if (inWedge(r.x, r.y, r.reach, a, HOUR_HALF, e.pos, e.radius)) damageUnit(s, ctx, e, r.damage * (isBoss(e) ? r.bossMul : 1), null, 6);
    pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'hour', r: r.reach, ang: a });
    addShake(s, 0.06);
    sound(s, 'boomSmall', { x: r.x + Math.cos(a) * r.reach * 0.6, y: r.y + Math.sin(a) * r.reach * 0.6 });
    r.hour++;
  }
  if (s.time < r.until) return true;
  damageArea(s, ctx, 'player', r, r.reach, r.last, 1, null, 6, r.bossMul);
  pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'twelve', r: r.reach, ang: 0 });
  addShake(s, 0.3);
  sound(s, 'boomBig', { x: r.x, y: r.y });
  return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

const weightOf = (f: UnitState): number => 1 + Math.min(2, f.stats.maxHp / 700);
/** 싸움터에 해시계가 없으면 세우고, 있으면 적이 가장 많은 쪽으로 바늘을 멈춘다 */
export function planDial(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = dialMech(s, who);
  if (!m || dialCharges(s, who) < 1) return false;
  const mine = troops(s, who), d = dialOf(s, who);
  if (mine.length < 2) return false;
  const foes = foesOf(s).filter((f) => mine.some((u) => dist2(u.pos, f.pos) <= 330 * 330));
  if (foes.length < 2 && !foes.some(isBoss)) return false;
  const near = d ? foes.filter((f) => dist2(f.pos, d) <= d.reach * d.reach) : [];
  if (d && near.length * 2 >= foes.length) {
    if (d.noonUntil > s.time) return false;
    let best = 0, bw = 0;
    for (const c of near) { const a = Math.atan2(c.pos.y - d.y, c.pos.x - d.x), w = near.reduce((q, f) => q + (inWedge(d.x, d.y, d.reach, a, d.half, f.pos, f.radius) ? weightOf(f) : 0), 0); if (w > bw) { bw = w; best = a; } }
    if (bw < 3) return false;
    return touchDial(s, ctx, { x: d.x + Math.cos(best) * d.reach * 0.7, y: d.y + Math.sin(best) * d.reach * 0.7 }, who).ok;
  }
  // 적 무리의 가운데에서 내 병력 쪽으로 조금 당겨 세운다 (볕이 양쪽에 닿게)
  const c = { x: foes.reduce((a, f) => a + f.pos.x, 0) / foes.length, y: foes.reduce((a, f) => a + f.pos.y, 0) / foes.length };
  const u = [...mine].sort((a, b) => dist2(a.pos, c) - dist2(b.pos, c))[0];
  return touchDial(s, ctx, { x: c.x + (u.pos.x - c.x) * 0.45, y: c.y + (u.pos.y - c.y) * 0.45 }, who).ok;
}
