/**
 * 5.14 테레스 (심층족 · 눈먼 작살 사냥꾼).
 * - 울림 말뚝: 충전이 차면 아군 곁에 뼈 말뚝을 박는다 (최대 maxStakes 개, 넘치면 가장 오래된 말뚝이 무너진다).
 *   말뚝 둘레(radius)의 적은 받는 피해가 vuln 만큼 늘고, 숨지 못한다 (잠복·은신이 풀리고, 땅속에 잠긴 보스도 솟는다).
 *   테레스(영웅)는 말뚝 곁의 적을 노릴 때 사거리가 stakeReach 만큼 더 닿는다 (combat.reachTo).
 * - 작살 꿰기·땅울림 경보·뼈 산탄 효과 (effects.ts 가 부른다).
 */
import { plainMech } from './docMastery';
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2, knockBack } from './combat';
import { unburrowUnit } from './deep';
import { dazeUnit } from './rift';
import { emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { blockedAt, navOf } from './nav';
import type { BattleState, CommanderMechanic, MechanicOwner, ProjectileDef, UnitState, Vec2 } from './types';
import { FENCE_MAX, fenceGuard, fenceSlow, trDocOf, updateTeresDoc } from './teresDoc';

export type StakeMech = Extract<CommanderMechanic, { type: 'echoStake' }>;
/** 바랜 뼈빛 · 울림빛 */
export const STAKE_COLOR = '#e2d6b4';
export const ECHO_COLOR = '#8fe0cf';
/** 말뚝 곁 표시가 남는 시간 (매 틱 다시 건다) */
const STAKE_HOLD = 0.3;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
const isFixed = (u: UnitState) => { const t = tagsOf(u); return t.includes('boss') || t.includes('structure') || t.includes('train') || u.stats.moveSpeed <= 0; };

export function stakeMech(s: BattleState, who: MechanicOwner): StakeMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'echoStake' ? m : null;
}

/** 서 있는 말뚝 (부서진 말뚝은 목록에서 지운다) */
export function liveStakes(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  const st = mstate(s, who);
  const out: UnitState[] = [];
  for (const id of st.stakes ?? []) {
    const u = s.units.find((x) => x.uid === id && x.hp > 0);
    if (u) out.push(u);
  }
  st.stakes = out.map((u) => u.uid);
  return out;
}

/** 말뚝을 박는다. 넘치면 가장 오래된 말뚝이 무너진다 */
export function placeStake(s: BattleState, m: StakeMech, pos: Vec2, who: MechanicOwner): UnitState | null {
  const stake = spawnUnit(s, m.stakeId, 'player', 'defense', pos);
  if (!stake) return null;
  const st = mstate(s, who);
  liveStakes(s, who);
  st.stakes = [...(st.stakes ?? []), stake.uid];
  const max = trDocOf(s, who) === 'fence' ? FENCE_MAX : m.maxStakes; // 테레스 「말뚝 울타리」 교리: 더 많이 박는다
  while (st.stakes.length > max) {
    const id = st.stakes.shift()!;
    const old = s.units.find((u) => u.uid === id);
    if (old) { old.expireAt = s.time; emit(s, 'debris', old.pos, STAKE_COLOR, { count: 8, speed: 80, life: 0.7, size: 2.6 }); }
  }
  emit(s, 'debris', pos, '#6a5a44', { count: 10, speed: 110, life: 0.6, size: 2.8 });
  emit(s, 'ring', pos, ECHO_COLOR, { life: 0.9, size: m.radius * 2 });
  sound(s, 'boomSmall', pos);
  return stake;
}

/** 이 적이 지금 말뚝 곁인가 */
export const isStaked = (s: BattleState, u: UnitState): boolean => (u.stakedUntil ?? 0) > s.time;

/**
 * 숨은 적을 드러낸다: 잠복은 풀리고, 은신은 sec 초 보이며, 땅속에 잠긴 보스는 곧바로 솟는다.
 * 땅속 길(굴)을 지나는 중인 적은 건드리지 않는다.
 */
export function revealFoe(s: BattleState, u: UnitState, sec: number): void {
  if (u.tunnelTo) return;
  if (u.submergedUntil !== undefined && u.submergedUntil > s.time) {
    // 굴벌레 보스: 다음 틱에 솟는다 (phase3Rules.updateSubmerge 가 솟는 처리를 맡는다)
    u.submergedUntil = s.time;
    emit(s, 'ring', u.pos, ECHO_COLOR, { life: 0.6, size: u.radius * 3 });
  } else if (u.burrowed) unburrowUnit(s, u);
  u.exposedUntil = Math.max(u.exposedUntil ?? 0, s.time + sec);
}

/** 매 틱: 말뚝 둘레의 적에게 표시를 걸고 드러낸다 */
export function updateStakes(s: BattleState, m: StakeMech, who: MechanicOwner): void {
  const stakes = liveStakes(s, who);
  updateTeresDoc(s, stakes, who); // 테레스 교리 (teresDoc.ts)
  if (!stakes.length) return;
  const doc = trDocOf(s, who);
  const pulse = Math.round(s.time * 30) % 45 === 0;
  for (const k of stakes) if (pulse) emit(s, 'ring', k.pos, ECHO_COLOR, { life: 0.8, size: m.radius * 2 });
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    let near = false;
    for (const k of stakes) if (dist2(k.pos, e.pos) <= (m.radius + e.radius) ** 2) { near = true; break; }
    if (!near) continue;
    // 「말뚝 울타리」 교리: 더 아프게 맞지 않고 느려진다
    if (doc === 'fence') fenceSlow(s, e, STAKE_HOLD);
    // 두 테레스(주력·AI 아군)의 말뚝이 겹치면 더 센 쪽 (「말뚝 울타리」·「짐승 굴」 교리는 숙련 「깊은 떨림」 몫만 더 아프게 맞는다)
    const vuln = doc === 'den' || doc === 'fence' ? Math.max(0, m.vuln - (plainMech('teres', 'echoStake')?.vuln ?? m.vuln)) : m.vuln;
    e.stakeVuln = isStaked(s, e) ? Math.max(e.stakeVuln ?? 0, vuln) : vuln;
    e.stakedUntil = s.time + STAKE_HOLD;
    revealFoe(s, e, STAKE_HOLD + 0.1);
  }
  if (doc === 'fence') fenceGuard(s, stakes, m.radius);
}

/** AI 판단용: 이 자리 둘레(r)의 적 점수 (보스·중장갑 3) */
export function stakeScore(s: BattleState, p: Vec2, r: number): number {
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, p) > r * r) continue;
    const t = tagsOf(e);
    n += t.includes('boss') || t.includes('heavy') ? 3 : 1;
  }
  return n;
}

/* ───────────── 스킬 효과 ───────────── */

const HARPOON_SHOT: ProjectileDef = { style: 'rail', speed: 0, color: STAKE_COLOR, trailLength: 0, splashRadius: 0, linger: 0.35, beamWidth: 1.4 };

function segDist(p: Vec2, ax: number, ay: number, bx: number, by: number): { d: number; t: number } {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / L));
  return { d: Math.hypot(p.x - (ax + dx * t), p.y - (ay + dy * t)), t };
}

/** 작살 꿰기: 선 위 첫 적에게 피해, 시작점 앞으로 끌어와 잠깐 묶는다 (보스·시설은 끌려오지 않는다). 맞힌 적 (없으면 null) */
export function harpoonStrike(
  s: BattleState, ctx: BattleCtx, from: Vec2, dir: number, e: { length: number; width: number; damage: number; stun: number },
  scale: number, bossK: (u: UnitState) => number, by: number | null,
): UnitState | null {
  const ex = from.x + Math.cos(dir) * e.length, ey = from.y + Math.sin(dir) * e.length;
  let best: UnitState | null = null, bt = Infinity;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || tagsOf(u).includes('structure')) continue;
    const r = segDist(u.pos, from.x, from.y, ex, ey);
    if (r.d > e.width / 2 + u.radius || r.t >= bt) continue;
    bt = r.t; best = u;
  }
  const tip = best ? { ...best.pos } : { x: ex, y: ey };
  s.projectiles.push({
    id: s.nextId++, ownerUid: by ?? -1, side: 'player', from: { ...from }, pos: { ...tip }, target: { ...tip },
    targetUid: null, targetPointId: null, damage: 0, siegeMultiplier: 1, def: HARPOON_SHOT, progress: 1, trail: [], impacted: false, fade: 0,
  });
  sound(s, 'shotRail', from);
  if (!best) return null;
  damageUnit(s, ctx, best, e.damage * scale * bossK(best), by);
  emit(s, 'spark', best.pos, STAKE_COLOR, { count: 8, speed: 140, life: 0.35, size: 2.4 });
  if (best.hp <= 0 || isFixed(best)) return best;
  // 끌어오기: 시작점(테레스) 바로 앞까지. 막힌 곳이면 조금씩 덜 끈다
  const src = by !== null ? s.units.find((x) => x.uid === by) : undefined;
  const stop = (src?.radius ?? 10) + best.radius + 30;
  const nav = navOf(ctx.mission);
  const dist = Math.max(0, Math.hypot(best.pos.x - from.x, best.pos.y - from.y) - stop);
  for (const k of [1, 0.75, 0.5, 0.25]) {
    const to = { x: best.pos.x - Math.cos(dir) * dist * k, y: best.pos.y - Math.sin(dir) * dist * k };
    if (nav && blockedAt(nav, to)) continue;
    best.leapFrom = { ...best.pos }; best.leapAt = s.time;
    best.pos = to; best.path = undefined; best.vel.x = 0; best.vel.y = 0;
    break;
  }
  best.slowFactor = 0; best.slowUntil = Math.max(best.slowUntil, s.time + e.stun);
  best.cooldown = Math.max(best.cooldown, e.stun);
  emit(s, 'ring', best.pos, STAKE_COLOR, { life: 0.4, size: best.radius * 3 });
  return best;
}

/** 땅울림 한 틱: 반지름 안 적을 느리게 하고 드러낸다 */
export function tremorTick(s: BattleState, at: Vec2, radius: number, slow: number, hold: number): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    if (dist2(u.pos, at) > (radius + u.radius) ** 2) continue;
    n++;
    revealFoe(s, u, hold);
    if (u.stats.moveSpeed <= 0) continue;
    const f = isBoss(u) ? 1 - slow * 0.5 : 1 - slow;
    if (!(s.time < u.slowUntil && u.slowFactor <= f)) { u.slowFactor = f; u.slowUntil = s.time + hold; }
  }
  return n;
}

/** 뼈 산탄: 부채꼴 안 적 모두에게 피해, 조금 밀어낸다 (보스·시설 제외) */
export function coneBlast(
  s: BattleState, ctx: BattleCtx, from: Vec2, dir: number, e: { range: number; arc: number; damage: number; push?: number; stun?: number },
  scale: number, bossK: (u: UnitState) => number, by: number | null,
): number {
  const half = (e.arc * Math.PI) / 180;
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    const dx = u.pos.x - from.x, dy = u.pos.y - from.y, d = Math.hypot(dx, dy);
    if (d > e.range + u.radius) continue;
    if (d > u.radius) {
      let a = Math.atan2(dy, dx) - dir;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      if (Math.abs(a) > half + Math.asin(Math.min(1, u.radius / d))) continue;
    }
    n++;
    damageUnit(s, ctx, u, e.damage * scale * bossK(u), by);
    if (u.hp > 0 && e.push) knockBack(s, ctx, u, from, e.push);
    if (u.hp > 0 && e.stun && !isFixed(u)) dazeUnit(s, u, e.stun);
  }
  for (let i = -2; i <= 2; i++) {
    const a = dir + (i / 2) * half;
    emit(s, 'debris', { x: from.x + Math.cos(a) * e.range * 0.4, y: from.y + Math.sin(a) * e.range * 0.4 }, STAKE_COLOR, { count: 3, speed: e.range * 1.6, life: 0.4, size: 2.2, dir: a, spread: 0.25 });
  }
  emit(s, 'flash', from, '#fff3d6', { life: 0.12, size: 40 });
  sound(s, 'shotHeavy', from);
  return n;
}
