/**
 * 5.102 라엘 (천인 · 별지기).
 * - 고유 장치 「별자리 잇기」(stars): recharge 초마다 별 하나, maxCharges 개까지 모아 둔다. 버튼을 누르고 내 병력 곁의 땅을 누르면
 *   그 위에 별이 뜬다(life 초, 동시에 maxStars 개. 넘치면 가장 오래된 별이 진다). 별이 셋이면 별자리가 이어진다.
 *    · 별자리 안(가장자리에서 EDGE 까지)의 아군: 공격력 +attack, 받는 피해 -guard
 *    · 별자리 안의 적: 초당 burn 피해, 이동 속도 -slow
 *    · 세기는 크기로 정해진다: 한 변 BASE_SIDE 인 정삼각형이 1배, 작게 그리면 최대 K_MAX 배, 크게 그리면 최소 K_MIN 배
 * - 패시브 「지는 별」: 별이 지거나 밀려나면 그 자리에 떨어져 둘레 적에게 피해.
 * - 교리 (패시브 대신): 넷째 별 · 유성우 · 따라오는 별.
 * - 스킬: 별똥별 · 별빛 내리기 · 별자리 옮기기. 궁극기 「북극성」: 지도 전체가 별자리 안이 되고 별이 쏟아진다.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, SkyStar, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type StarMech = Extract<CommanderMechanic, { type: 'stars' }>;
type PoleRun = Extract<UltRun, { kind: 'poleStar' }>;

export const STAR_LIGHT = '#dfe6ff';
export const STAR_GOLD = '#ffe2a0';
export const STAR_KEY = 'rlStars';
/** 이 변 길이의 정삼각형이 1배 세기 */
export const BASE_SIDE = 380;
export const K_MIN = 0.6;
export const K_MAX = 1.6;
/** 선 바깥으로도 이만큼은 안으로 친다 */
export const EDGE = 40;
/** 넷째 별 교리: 넓이를 이만큼으로 셈한다 (넓어져도 덜 약해진다) */
export const FOUR_AREA = 0.6;
/** 유성우 교리: 간격(초)·피해·반지름 */
export const RAIN = { every: 1.6, damage: 70, radius: 75 };
/** 따라오는 별 교리: 별이 부대를 쫓는 빠르기와 별자리 세기 */
export const FOLLOW = { speed: 60, mul: 0.8 };
const TICK = 0.25;
const FX_LIFE = 2.4;

export type RlDoc = 'four' | 'rain' | 'follow';
const DOC_OF: Record<string, RlDoc> = { rl_docFour: 'four', rl_docRain: 'rain', rl_docFollow: 'follow' };
export const rlDocOf = (s: BattleState, who: MechanicOwner): RlDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'rael' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function starMech(s: BattleState, who: MechanicOwner): StarMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'stars' ? m : null;
}
export const starsOf = (s: BattleState, who: MechanicOwner = 'player'): SkyStar[] => mstate(s, who).stars ?? [];
export const starCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).starCharges ?? 0;
export const maxStars = (s: BattleState, m: StarMech, who: MechanicOwner): number => m.maxStars + (rlDocOf(s, who) === 'four' ? 1 : 0);

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
function middle(us: Array<{ pos: Vec2 }>): Vec2 | null {
  if (!us.length) return null;
  return { x: us.reduce((a, u) => a + u.pos.x, 0) / us.length, y: us.reduce((a, u) => a + u.pos.y, 0) / us.length };
}
export function pushFx(s: BattleState, f: NonNullable<BattleState['starFx']>[number]): void {
  const list = (s.starFx ??= []);
  list.push(f);
  if (list.length > 64) list.shift();
}

/* ───────────── 별자리 모양 ───────────── */

/** 별을 가운데 둘레로 차례차례 이은 꼭짓점 (선이 엇갈리지 않게) */
export function ringOf(stars: Vec2[]): Vec2[] {
  const c = { x: stars.reduce((a, p) => a + p.x, 0) / stars.length, y: stars.reduce((a, p) => a + p.y, 0) / stars.length };
  return [...stars].sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
}
export function areaOf(ring: Vec2[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p.x * q.y - q.x * p.y; }
  return Math.abs(a) / 2;
}
const BASE_AREA = (Math.sqrt(3) / 4) * BASE_SIDE * BASE_SIDE;
/** 별자리 세기 (별이 셋보다 적으면 0) */
export function starPower(s: BattleState, who: MechanicOwner, stars: Vec2[] = starsOf(s, who)): number {
  if (stars.length < 3) return 0;
  const doc = rlDocOf(s, who);
  const area = Math.max(1, areaOf(ringOf(stars)) * (doc === 'four' && stars.length > 3 ? FOUR_AREA : 1));
  return Math.min(K_MAX, Math.max(K_MIN, Math.sqrt(BASE_AREA / area))) * (doc === 'follow' ? FOLLOW.mul : 1);
}
function segDist2(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return (p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2;
}
export function insideRing(p: Vec2, ring: Vec2[], edge = EDGE): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  if (inside) return true;
  return ring.some((a, i) => segDist2(p, a, ring[(i + 1) % ring.length]) <= edge * edge);
}
/** 이 자리의 별자리 세기 (밖이면 0). 북극성이 떠 있으면 어디든 1 이상 */
export function starAt(s: BattleState, who: MechanicOwner, p: Vec2): number {
  const pole = s.ultRuns?.some((r) => r.kind === 'poleStar' && r.who === who) ? 1 : 0;
  const st = starsOf(s, who);
  return st.length >= 3 && insideRing(p, ringOf(st)) ? Math.max(pole, starPower(s, who)) : pole;
}

/* ───────────── 별 띄우기 ───────────── */

function settle(st: MechanicState, max: number): void {
  let n = st.starCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.starCharges = n;
}

/** 별이 진다. 패시브 「지는 별」이면 떨어져 피해를 준다 */
function setStar(s: BattleState, ctx: BattleCtx, m: StarMech, who: MechanicOwner, p: SkyStar): void {
  const falls = rlDocOf(s, who) === null;
  pushFx(s, { x: p.x, y: p.y, at: s.time, kind: falls ? 'drop' : 'fade', r: m.fallRadius });
  if (!falls) return;
  damageArea(s, ctx, 'player', p, m.fallRadius, m.fallDamage, 1);
  emit(s, 'flash', p, STAR_LIGHT, { life: 0.2, size: m.fallRadius });
  sound(s, 'boomSmall', p);
}

export function starValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = starMech(s, who);
  const { width, height } = ctx.mission.map;
  return !!m && starCharges(s, who) >= 1 && pos.x >= 0 && pos.y >= 0 && pos.x <= width && pos.y <= height && nearFriendly(s, ctx, pos, m.maxDistance, who);
}
export function useStar(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = starMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), have = st.starCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  if (!starValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  const stars = (st.stars ??= []);
  stars.push({ x: pos.x, y: pos.y, born: s.time, until: s.time + m.life });
  while (stars.length > maxStars(s, m, who)) setStar(s, ctx, m, who, stars.shift()!);
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.starCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'rise', r: 40 });
  if (stars.length >= 3) { pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'link', r: 60 }); st.starLinkAt = s.time; if (who === 'player') st.starLinks = (st.starLinks ?? 0) + 1; }
  sound(s, 'upgrade', pos);
  return { ok: true };
}

/* ───────────── 매 틱 ───────────── */

/** 안에 든 병력에 거는 것 (k 배 세기) */
function bless(s: BattleState, ctx: BattleCtx, m: StarMech, k: (p: Vec2) => number, buffs = true): void {
  for (const u of [...s.units]) {
    if (u.hp <= 0 || u.riftHeld) continue;
    const p = k(u.pos);
    if (p <= 0) continue;
    if (u.side === 'player') {
      if (!buffs || isStructure(u)) continue;
      const mods: StatModifier[] = [{ stat: 'attackDamage', op: 'mul', value: m.attack * p }, { stat: 'damageTaken', op: 'mul', value: -Math.min(0.5, m.guard * p) }];
      const haste = unitById.get(u.defId)?.starHaste; // 천구의는 별자리 안에서 더 빨리 쏜다
      if (haste) mods.push({ stat: 'attackCooldown', op: 'mul', value: -(1 - 1 / (1 + haste)) });
      keyedBuff(s, u, STAR_KEY, TICK * 2.4, mods);
    } else {
      if (!isStructure(u) && !isBoss(u)) {
        const f = 1 - m.slow * p, cur = s.time < u.slowUntil ? u.slowFactor : 1;
        if (cur > f) { u.slowFactor = f; u.slowUntil = s.time + TICK * 1.6; }
      }
      damageUnit(s, ctx, u, m.burn * p * TICK, null, 999);
    }
  }
}
const tickNow = (s: BattleState, every: number, dt: number): boolean => Math.floor(s.time / every) !== Math.floor((s.time - dt) / every);

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateStars(s: BattleState, ctx: BattleCtx, m: StarMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  settle(st, m.maxCharges);
  const doc = rlDocOf(s, who);
  const stars = st.stars ?? [];
  if (stars.some((p) => p.until <= s.time)) {
    st.stars = stars.filter((p) => p.until > s.time);
    for (const p of stars) if (p.until <= s.time) setStar(s, ctx, m, who, p);
  }
  const live = st.stars ?? [];
  if (doc === 'follow' && live.length) {
    // 「따라오는 별」: 모양을 지킨 채 부대 한가운데를 천천히 쫓는다
    const to = middle(troops(s, who)), at = middle(live.map((p) => ({ pos: p })));
    if (to && at) {
      const dx = to.x - at.x, dy = to.y - at.y, d = Math.hypot(dx, dy), step = Math.min(d, FOLLOW.speed * dt);
      if (d > 30) for (const p of live) { p.x += (dx / d) * step; p.y += (dy / d) * step; }
    }
  }
  if (live.length < 3 || s.ultRuns?.some((r) => r.kind === 'poleStar' && r.who === who)) return; // 북극성이 떠 있는 동안은 궁극기가 대신 건다
  const ring = ringOf(live), k = starPower(s, who, live);
  if (tickNow(s, TICK, dt)) bless(s, ctx, m, (p) => (insideRing(p, ring) ? k : 0), doc !== 'rain');
  if (doc === 'rain' && tickNow(s, RAIN.every, dt)) {
    const e = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld && insideRing(u.pos, ring)).sort((a, b) => b.hp - a.hp)[0];
    if (e) {
      pushFx(s, { x: e.pos.x, y: e.pos.y, at: s.time, kind: 'meteor', r: RAIN.radius });
      damageArea(s, ctx, 'player', { ...e.pos }, RAIN.radius, RAIN.damage * k, 1);
    }
  }
}
export function pruneStarFx(s: BattleState): void {
  if (s.starFx?.length && s.time - s.starFx[0].at > FX_LIFE) s.starFx = s.starFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

/** 별똥별: delay 초 뒤 떨어진다. 별자리 안의 적을 노리면 더 아프다 */
export function skyFallTick(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'skyFall' }>): void {
  if (!fx.starShown) { fx.starShown = true; pushFx(s, { x: fx.pos.x, y: fx.pos.y, at: s.time, kind: 'meteor', r: e.radius, land: e.delay }); }
  if (fx.elapsed < e.delay) return;
  const own = fx.owner === 'allyAI' ? 'allyAI' : 'player';
  const k = starAt(s, own, fx.pos);
  damageArea(s, ctx, fx.side, fx.pos, e.radius, e.damage * (1 + e.inStar * Math.min(1, k)) * fx.scale, 1);
  emit(s, 'flash', fx.pos, STAR_LIGHT, { life: 0.25, size: e.radius * 1.2 });
  addShake(s, 0.08);
  sound(s, 'boomBig', fx.pos);
  fx.done = true;
}
/** 별빛 내리기: 별자리 안(별자리가 없으면 별마다 둘레)의 아군이 회복하고 적이 느려진다 */
export function starShower(s: BattleState, who: MechanicOwner, e: Extract<Effect, { kind: 'starShower' }>, scale = 1): number {
  const st = starsOf(s, who), linked = st.length >= 3, ring = linked ? ringOf(st) : [];
  const pole = s.ultRuns?.some((r) => r.kind === 'poleStar' && r.who === who) ?? false;
  const inside = (p: Vec2) => pole || (linked ? insideRing(p, ring) : st.some((q) => dist2(q, p) <= e.radius * e.radius));
  let n = 0;
  for (const u of s.units) {
    if (u.hp <= 0 || u.riftHeld || isStructure(u) || !inside(u.pos)) continue;
    if (u.side === 'player') {
      if (u.hp < u.stats.maxHp) { u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal * scale); n++; }
      emit(s, 'spark', u.pos, STAR_GOLD, { count: 4, speed: 40, life: 0.8, size: 2.4, dir: -Math.PI / 2, spread: 0.8 });
    } else if (!isBoss(u)) {
      const f = 1 - e.slow, cur = s.time < u.slowUntil ? u.slowFactor : 1;
      if (cur >= f) { u.slowFactor = f; u.slowUntil = s.time + e.duration; }
    }
  }
  for (const p of st) pushFx(s, { x: p.x, y: p.y, at: s.time, kind: 'shower', r: e.radius });
  sound(s, 'upgrade');
  return n;
}
/** 별자리 옮기기: 별들의 한가운데가 누른 곳으로 간다. 모양은 그대로, 별이 extend 초 더 산다 */
export function moveStars(s: BattleState, who: MechanicOwner, pos: Vec2, extend: number): boolean {
  const st = starsOf(s, who), c = middle(st.map((p) => ({ pos: p })));
  if (!c) return false;
  for (const p of st) {
    const from = { x: p.x, y: p.y };
    p.x += pos.x - c.x; p.y += pos.y - c.y; p.until += extend;
    pushFx(s, { ...from, at: s.time, kind: 'fly', r: 40, to: { x: p.x, y: p.y } });
  }
  if (st.length >= 3) mstate(s, who).starLinkAt = s.time;
  sound(s, 'suitShift', pos);
  return true;
}

/* ───────────── 궁극기 북극성 ───────────── */

const FALLBACK: StarMech = { type: 'stars', name: '', description: '', recharge: 9, maxCharges: 3, maxStars: 3, maxDistance: 420, life: 45, attack: 0.16, guard: 0.1, burn: 12, slow: 0.15, fallRadius: 110, fallDamage: 90 };
export const POLE_FALL = 0.6;
export function startPole(s: BattleState, sp: Extract<UltSpecial, { kind: 'poleStar' }>, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'poleStar', who, start: s.time, until: s.time + sp.duration, next: s.time + 1, interval: sp.interval, radius: sp.radius, damage: sp.damage, bossMul: sp.bossMul, power: sp.power, last: s.time, falling: [] });
  sound(s, 'skill');
}
/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepPole(s: BattleState, ctx: BattleCtx, r: PoleRun): boolean {
  const m = starMech(s, r.who) ?? FALLBACK, dt = s.time - r.last;
  r.last = s.time;
  if (dt > 0 && tickNow(s, TICK, dt)) { const st = starsOf(s, r.who), ring = st.length >= 3 ? ringOf(st) : null, k = Math.max(r.power, starPower(s, r.who)); bless(s, ctx, m, (p) => (ring && insideRing(p, ring) ? k : r.power)); }
  if (s.time >= r.next && s.time + POLE_FALL < r.until) {
    r.next += r.interval;
    const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
    let best: UnitState | null = null, bw = 0;
    for (const c of foes) {
      const used = r.falling.filter((f) => s.time - f.at < 1 && dist2(f, c.pos) < r.radius * r.radius).length;
      const w = foes.reduce((a, f) => a + (dist2(f.pos, c.pos) <= r.radius * r.radius ? (isBoss(f) ? 6 : 1 + Math.min(3, f.stats.maxHp / 800)) : 0), 0) / (1 + used);
      if (w > bw) { bw = w; best = c; }
    }
    if (best) { r.falling.push({ x: best.pos.x, y: best.pos.y, at: s.time + POLE_FALL, done: false }); pushFx(s, { x: best.pos.x, y: best.pos.y, at: s.time, kind: 'meteor', r: r.radius, land: POLE_FALL }); }
  }
  for (const f of r.falling) {
    if (f.done || s.time < f.at) continue;
    f.done = true;
    for (const e of [...s.units]) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || dist2(e.pos, f) > (r.radius + e.radius) ** 2) continue;
      damageUnit(s, ctx, e, r.damage * (isBoss(e) ? r.bossMul : 1), null, 4);
    }
    addShake(s, 0.05);
    sound(s, 'boomSmall', f);
  }
  return s.time < r.until;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 싸움터 둘레에 정삼각형으로 띄운다: 이미 뜬 별에서 가장 먼 꼭짓점부터. 별자리가 싸움을 감싸고 있으면 아낀다 */
export function starSpot(s: BattleState, ctx: BattleCtx, who: MechanicOwner): Vec2 | null {
  const m = starMech(s, who);
  if (!m || starCharges(s, who) < 1) return null;
  const mine = troops(s, who), foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
  const near = foes.filter((f) => mine.some((u) => dist2(u.pos, f.pos) <= 360 * 360));
  if (mine.length < 3 || near.length < 2) return null;
  const a = middle(mine.filter((u) => near.some((f) => dist2(u.pos, f.pos) <= 360 * 360)))!, b = middle(near)!;
  const c = { x: a.x * 0.6 + b.x * 0.4, y: a.y * 0.6 + b.y * 0.4 };
  const st = starsOf(s, who);
  if (st.length >= maxStars(s, m, who) && insideRing(c, ringOf(st))) return null;
  const R = 200, dir = Math.atan2(b.y - a.y, b.x - a.x), n = maxStars(s, m, who);
  let best: Vec2 | null = null, bd = -1;
  for (let i = 0; i < n; i++) {
    const t = dir + ((i + 0.5) / n) * Math.PI * 2, p = { x: c.x + Math.cos(t) * R, y: c.y + Math.sin(t) * R };
    if (!starValid(s, ctx, p, who)) continue;
    const d = st.length ? Math.min(...st.map((q) => dist2(q, p))) : 1;
    if (d > bd && (!st.length || d > 90 * 90)) { bd = d; best = p; }
  }
  return best;
}
/** 별자리를 옮길 만한가: 별자리가 이어졌는데 싸움이 그 밖에서 벌어질 때 싸움 한가운데 */
export function moveSpot(s: BattleState, who: MechanicOwner): Vec2 | null {
  const st = starsOf(s, who);
  if (st.length < 3) return null;
  const mine = troops(s, who), near = mine.filter((u) => s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, u.pos) <= 320 * 320));
  if (near.length < 4) return null;
  const c = middle(near)!;
  return insideRing(c, ringOf(st)) ? null : c;
}
