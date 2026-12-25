/**
 * 5.103 벨켄 (심층 · 화구지기).
 * - 고유 장치 「화구 트기」(vents): recharge 초마다 화구를 틀 힘이 하나, maxCharges 개까지. 버튼을 누르고 내 병력 곁의 땅을 누르면
 *   화구가 트인다(동시에 maxVents 개. 넘치면 가장 오래된 화구가 닫힌다). 화구의 압력은 fillTime 초에 걸쳐 0→1 로 저절로 찬다.
 *   버튼을 누르고 이미 튼 화구를 누르면(PICK 안) 그 화구가 터진다. 오래 참은 화구일수록 넓고 세다.
 *    · 피해 damage × 압력^POW, 반지름 radius × (0.6 + 0.4 × 압력), 압력 STUN_AT 부터 적이 튕겨 어지러워한다
 *    · 터진 자리에는 POOL 초 동안 용암이 남는다. 화구는 닫히지 않고 다시 0부터 찬다
 * - 패시브 「이어진 땅속」: 화구 하나가 터지면 다른 화구의 압력이 LINK 만큼 오른다.
 * - 교리 (패시브 대신): 줄화산 · 새는 틈 · 깊은 화구.
 * - 스킬: 화산탄(공용 포격) · 압력 돋우기 · 더운 김. 궁극기 「깨어난 산」: 누른 곳에 화산이 솟아 용암덩이를 쏟는다.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageArea, damageUnit, dist2, knockBack } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { dazeUnit } from './rift';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, UltRun, UltSpecial, UnitState, Vec2, VentState } from './types';

export type VentMech = Extract<CommanderMechanic, { type: 'vents' }>;
type PeakRun = Extract<UltRun, { kind: 'wokenPeak' }>;

export const LAVA = '#ff8a3c';
export const EMBER = '#ffd08a';
/** 화구를 눌렀다고 볼 거리 */
export const PICK = 80;
/** 이만큼은 차야 터뜨릴 수 있다 */
export const MIN_P = 0.25;
export const POW = 1.3;
/** 이 압력부터 적이 어지러워한다 (다 찼을 때 STUN 초) */
export const STUN_AT = 0.5;
export const STUN = 1.4;
/** 용암 웅덩이: 남는 시간(초)과 초당 피해 */
export const POOL = { life: 4, dps: 24 };
/** 이어진 땅속: 곁 화구 압력 */
export const LINK = 0.25;
/** 줄화산 교리: 함께 터지는 압력 · 간격 · 피해 배율 */
export const CHAIN = { at: 0.4, gap: 0.35, mul: 0.85 };
/** 새는 틈 교리: 저절로 터지는 압력 */
export const LEAK = 0.5;
/** 깊은 화구 교리: 화구 하나, 압력 한계, 반지름 배율 */
export const DEEP = { max: 2, radius: 1.2 };
const TICK = 0.25;
const FX_LIFE = 5;

export type VnDoc = 'chain' | 'leak' | 'deep';
const DOC_OF: Record<string, VnDoc> = { vn_docChain: 'chain', vn_docLeak: 'leak', vn_docDeep: 'deep' };
export const vnDocOf = (s: BattleState, who: MechanicOwner): VnDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'velken' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function ventMech(s: BattleState, who: MechanicOwner): VentMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'vents' ? m : null;
}
export const ventsOf = (s: BattleState, who: MechanicOwner = 'player'): VentState[] => mstate(s, who).vents ?? [];
export const ventCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).ventCharges ?? 0;
export const maxVents = (s: BattleState, m: VentMech, who: MechanicOwner): number => (vnDocOf(s, who) === 'deep' ? 1 : m.maxVents);
export const maxPressure = (s: BattleState, who: MechanicOwner): number => (vnDocOf(s, who) === 'deep' ? DEEP.max : 1);
/** 지금 압력으로 터졌을 때의 반지름과 피해 */
export const burstRadius = (s: BattleState, m: VentMech, who: MechanicOwner, p: number): number =>
  m.radius * (0.6 + 0.4 * Math.min(1, p)) * (vnDocOf(s, who) === 'deep' ? DEEP.radius : 1);
export const burstDamage = (s: BattleState, m: VentMech, who: MechanicOwner, p: number): number =>
  m.damage * p ** POW * (vnDocOf(s, who) === 'chain' ? CHAIN.mul : 1);

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
function middle(us: UnitState[]): Vec2 {
  return { x: us.reduce((a, u) => a + u.pos.x, 0) / us.length, y: us.reduce((a, u) => a + u.pos.y, 0) / us.length };
}
function pushFx(s: BattleState, f: NonNullable<BattleState['ventFx']>[number]): void {
  const list = (s.ventFx ??= []);
  list.push(f);
  if (list.length > 72) list.shift();
}
const tickNow = (s: BattleState, every: number, dt: number): boolean => Math.floor(s.time / every) !== Math.floor((s.time - dt) / every);

/* ───────────── 트기 · 터뜨리기 ───────────── */

/** 이 자리에서 누른 화구 (가장 가까운 것) */
export function ventAt(s: BattleState, who: MechanicOwner, pos: Vec2): VentState | null {
  let best: VentState | null = null, bd = PICK * PICK;
  for (const v of ventsOf(s, who)) { const d = dist2(v, pos); if (d <= bd) { bd = d; best = v; } }
  return best;
}
/** 버튼을 눌러 볼 만한가: 틀 힘이 있거나, 터뜨릴 화구가 있다 */
export const ventReady = (s: BattleState, who: MechanicOwner = 'player'): boolean => ventCharges(s, who) >= 1 || ventsOf(s, who).some((v) => v.p >= MIN_P);

export function ventValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = ventMech(s, who);
  if (!m) return false;
  const v = ventAt(s, who, pos);
  if (v) return v.p >= MIN_P;
  const { width, height } = ctx.mission.map;
  return ventCharges(s, who) >= 1 && pos.x >= 0 && pos.y >= 0 && pos.x <= width && pos.y <= height && nearFriendly(s, ctx, pos, m.maxDistance, who);
}

/** 화구가 터진다. force: 압력을 이만큼으로 셈한다 (궁극기) */
export function burst(s: BattleState, ctx: BattleCtx, m: VentMech, who: MechanicOwner, v: VentState, force?: number): void {
  const p = force ?? v.p, r = burstRadius(s, m, who, p);
  v.p = 0; v.due = undefined; v.last = s.time;
  damageArea(s, ctx, 'player', v, r, burstDamage(s, m, who, p), 1);
  if (p >= STUN_AT) for (const e of foesOf(s)) {
    if (isStructure(e) || isBoss(e) || dist2(e.pos, v) > (r + e.radius) ** 2) continue;
    dazeUnit(s, e, STUN * Math.min(1, p));
  }
  const pools = (mstate(s, who).lavaPools ??= []);
  pools.push({ x: v.x, y: v.y, r: r * 0.75, until: s.time + POOL.life });
  if (pools.length > 8) pools.shift();
  pushFx(s, { x: v.x, y: v.y, at: s.time, kind: 'burst', r, p });
  emit(s, 'flash', v, LAVA, { life: 0.25, size: r * 1.2 });
  addShake(s, 0.05 + 0.09 * Math.min(1.5, p));
  sound(s, p >= 0.6 ? 'boomBig' : 'boomSmall', v);
  if (who === 'player') { const st = mstate(s, who); st.ventBursts = (st.ventBursts ?? 0) + 1; }
}
/** 하나가 터진 뒤: 곁 화구가 따라 오르거나(패시브) 줄줄이 터진다(줄화산) */
function ripple(s: BattleState, who: MechanicOwner, from: VentState): void {
  const doc = vnDocOf(s, who);
  const rest = ventsOf(s, who).filter((v) => v !== from);
  if (doc === null) for (const v of rest) { v.p = Math.min(maxPressure(s, who), v.p + LINK); pushFx(s, { x: from.x, y: from.y, tx: v.x, ty: v.y, at: s.time, kind: 'link', r: 0, p: v.p }); }
  if (doc === 'chain') {
    let n = 0;
    for (const v of rest.sort((a, b) => dist2(a, from) - dist2(b, from))) {
      if (v.p < CHAIN.at || v.due !== undefined) continue;
      v.due = s.time + CHAIN.gap * ++n;
      pushFx(s, { x: from.x, y: from.y, tx: v.x, ty: v.y, at: s.time, kind: 'link', r: 0, p: v.p });
    }
  }
}

export function useVent(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; burst: boolean } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = ventMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), v = ventAt(s, who, pos);
  if (v) {
    if (v.p < MIN_P) return { ok: false, reason: 'charge' };
    burst(s, ctx, m, who, v);
    ripple(s, who, v);
    if (who === 'player') st.uses = (st.uses ?? 0) + 1;
    return { ok: true, burst: true };
  }
  const have = st.ventCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  if (!ventValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  const vents = (st.vents ??= []);
  vents.push({ x: pos.x, y: pos.y, born: s.time, p: 0 });
  while (vents.length > maxVents(s, m, who)) { const old = vents.shift()!; pushFx(s, { x: old.x, y: old.y, at: s.time, kind: 'close', r: 60, p: old.p }); }
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.ventCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'open', r: 60, p: 0 });
  sound(s, 'upgrade', pos);
  return { ok: true, burst: false };
}

/* ───────────── 매 틱 ───────────── */

function settle(st: MechanicState, max: number): void {
  let n = st.ventCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.ventCharges = n;
}
/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateVents(s: BattleState, ctx: BattleCtx, m: VentMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who), doc = vnDocOf(s, who), top = maxPressure(s, who);
  settle(st, m.maxCharges);
  for (const v of [...(st.vents ?? [])]) {
    v.p = Math.min(top, v.p + dt / m.fillTime);
    if (v.due !== undefined && s.time >= v.due) burst(s, ctx, m, who, v);
    // 「새는 틈」: 반쯤 차면 곁에 적이 있을 때 저절로 터진다
    else if (doc === 'leak' && v.p >= LEAK) { const r = burstRadius(s, m, who, v.p); if (foesOf(s).some((e) => dist2(e.pos, v) <= r * r)) burst(s, ctx, m, who, v); }
  }
  if (st.lavaPools?.length) {
    st.lavaPools = st.lavaPools.filter((l) => l.until > s.time);
    if (tickNow(s, TICK, dt)) for (const e of foesOf(s)) if (st.lavaPools.some((l) => dist2(l, e.pos) <= l.r * l.r)) damageUnit(s, ctx, e, POOL.dps * TICK, null, 999);
  }
  // 현무암 거수: 화구 곁에서는 더 빨리 친다
  if (st.vents?.length && tickNow(s, TICK, dt)) for (const u of troops(s, who)) {
    const haste = unitById.get(u.defId)?.ventHaste;
    if (haste && st.vents.some((v) => dist2(v, u.pos) <= (m.radius + 50) ** 2)) keyedBuff(s, u, 'vnWarm', TICK * 2.4, [{ stat: 'attackCooldown', op: 'mul', value: -(1 - 1 / (1 + haste)) }]);
  }
}
export function pruneVentFx(s: BattleState): void {
  if (s.ventFx?.length && s.time - s.ventFx[0].at > FX_LIFE) s.ventFx = s.ventFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

/** 압력 돋우기: 튼 화구 모두의 압력이 오른다 */
export function stokeVents(s: BattleState, who: MechanicOwner, amount: number): number {
  const vs = ventsOf(s, who);
  for (const v of vs) { v.p = Math.min(maxPressure(s, who), v.p + amount); pushFx(s, { x: v.x, y: v.y, at: s.time, kind: 'stoke', r: 70, p: v.p }); }
  if (vs.length) sound(s, 'upgrade');
  return vs.length;
}
/** 더운 김: 화구마다 둘레 아군이 회복하고 잠깐 덜 다친다 */
export function warmSteam(s: BattleState, who: MechanicOwner, e: Extract<Effect, { kind: 'warmSteam' }>, scale = 1): number {
  const vs = ventsOf(s, who);
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || isStructure(u) || !vs.some((v) => dist2(v, u.pos) <= e.radius * e.radius)) continue;
    if (u.hp < u.stats.maxHp) { u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal * scale); n++; }
    keyedBuff(s, u, 'vnSteam', e.duration, [{ stat: 'damageTaken', op: 'mul', value: -e.guard }]);
  }
  for (const v of vs) pushFx(s, { x: v.x, y: v.y, at: s.time, kind: 'steam', r: e.radius, p: v.p });
  if (vs.length) sound(s, 'suitShift');
  return n;
}

/* ───────────── 궁극기 깨어난 산 ───────────── */

const FALLBACK: VentMech = { type: 'vents', name: '', description: '', recharge: 14, maxCharges: 2, maxVents: 3, maxDistance: 420, fillTime: 16, radius: 160, damage: 320 };
export const LAVA_FALL = 0.7;
export function startPeak(s: BattleState, sp: Extract<UltSpecial, { kind: 'wokenPeak' }>, pos: Vec2, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'wokenPeak', who, x: pos.x, y: pos.y, start: s.time, until: s.time + sp.duration, next: s.time + 1.2, last: s.time, interval: sp.interval, reach: sp.reach, radius: sp.radius, damage: sp.damage, bossMul: sp.bossMul, n: 0, falling: [] });
  // 산이 깨면 튼 화구도 모두 가득 차 차례로 터진다
  ventsOf(s, who).forEach((v, i) => { v.p = maxPressure(s, who); v.due = s.time + 0.8 + i * 0.4; });
  addShake(s, 0.2);
  sound(s, 'boomBig', pos);
}
/** 솟는 산이 한가운데의 적을 산자락 밖으로 밀어낸다 (산에 가려 안 보이지 않게) */
export const PEAK_CORE = 85;
function shove(s: BattleState, ctx: BattleCtx, at: Vec2): void {
  for (const e of foesOf(s)) { const d = Math.sqrt(dist2(e.pos, at)); if (d < PEAK_CORE) knockBack(s, ctx, e, at, PEAK_CORE - d + 15); }
}
/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepPeak(s: BattleState, ctx: BattleCtx, r: PeakRun): boolean {
  const dt = s.time - r.last;
  r.last = s.time;
  const base = dist2;
  // 솟는 순간: 산자락의 적이 크게 다친다
  if (r.n === 0 && s.time >= r.start + 0.8) { r.n = 1; damageArea(s, ctx, 'player', r, r.reach * 0.45, r.damage * 2.5, 1, null, 0, r.bossMul); shove(s, ctx, r); addShake(s, 0.18); }
  if (s.time >= r.next && s.time + LAVA_FALL < r.until) {
    r.next += r.interval;
    const foes = foesOf(s).filter((e) => base(e.pos, r) <= r.reach * r.reach);
    let best: UnitState | null = null, bw = 0;
    for (const c of foes) {
      const used = r.falling.filter((f) => s.time - f.at < 1 && base(f, c.pos) < r.radius * r.radius).length;
      const w = foes.reduce((a, f) => a + (base(f.pos, c.pos) <= r.radius * r.radius ? (isBoss(f) ? 6 : 1 + Math.min(3, f.stats.maxHp / 800)) : 0), 0) / (1 + used);
      if (w > bw) { bw = w; best = c; }
    }
    // 노릴 적이 없으면 둘레에 고르게 (보기 좋게, 늘 같은 차례로)
    const a = r.n++ * 2.4, to = best ? { ...best.pos } : { x: r.x + Math.cos(a) * r.reach * 0.6, y: r.y + Math.sin(a) * r.reach * 0.6 };
    r.falling.push({ ...to, at: s.time + LAVA_FALL, done: false });
    pushFx(s, { x: r.x, y: r.y, tx: to.x, ty: to.y, at: s.time, kind: 'bomb', r: r.radius, p: 1 });
  }
  for (const f of r.falling) {
    if (f.done || s.time < f.at) continue;
    f.done = true;
    damageArea(s, ctx, 'player', f, r.radius, r.damage, 1, null, 4, r.bossMul);
    addShake(s, 0.05);
    sound(s, 'boomSmall', f);
  }
  // 산자락은 뜨겁다
  if (dt > 0 && tickNow(s, TICK, dt)) for (const e of foesOf(s)) if (base(e.pos, r) <= (r.reach * 0.4) ** 2) damageUnit(s, ctx, e, POOL.dps * 1.5 * TICK, null, 999);
  return s.time < r.until;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 다 찬 화구에 적이 둘 넘게 걸리면 터뜨리고, 싸움이 화구 없는 곳에서 벌어지면 적이 몰린 자리에 튼다 */
export function planVents(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = ventMech(s, who) ?? FALLBACK, foes = foesOf(s);
  for (const v of ventsOf(s, who)) {
    if (v.p < 0.6 || v.due !== undefined) continue;
    const r = burstRadius(s, m, who, v.p), hit = foes.filter((e) => dist2(e.pos, v) <= r * r);
    if (hit.length >= (v.p >= 0.95 ? 2 : 4) || hit.some((e) => isBoss(e) && v.p >= 0.95)) return useVent(s, ctx, v, who).ok;
  }
  if (ventCharges(s, who) < 1) return false;
  const mine = troops(s, who), near = foes.filter((f) => mine.some((u) => dist2(u.pos, f.pos) <= 360 * 360));
  if (mine.length < 3 || near.length < 2) return false;
  const front = mine.filter((u) => near.some((f) => dist2(u.pos, f.pos) <= 360 * 360)), a = middle(front), b = middle(near);
  // 적은 내 병력 쪽으로 온다: 적과 나 사이, 내 쪽에 조금 가깝게. 이미 화구가 있으면 옆으로 비킨다
  const base = { x: a.x * 0.45 + b.x * 0.55, y: a.y * 0.45 + b.y * 0.55 }, dir = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
  const st = ventsOf(s, who);
  if (st.filter((v) => dist2(v, base) <= 300 * 300).length >= maxVents(s, m, who)) return false;
  for (const off of [0, 150, -150, 260, -260]) {
    const p = { x: base.x + Math.cos(dir) * off, y: base.y + Math.sin(dir) * off };
    if (st.some((v) => dist2(v, p) < 130 * 130)) continue;
    if (ventValid(s, ctx, p, who)) return useVent(s, ctx, p, who).ok;
  }
  return false;
}
