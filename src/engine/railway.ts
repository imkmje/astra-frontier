/**
 * 5.24 로코 (고철 · 궤도 기관사).
 * - 고유 장치 「선로 깔기」: 충전이 차면 두 점을 골라 선로를 깐다. 첫 점은 아군 곁(maxDistance)이어야 하고,
 *   길이는 maxLength 까지 (더 멀면 첫 점에서 그 길이로 잘린다). 선로는 한 쪽에 하나뿐: 새로 깔면 옛 선로와 열차는 걷힌다.
 *   duration 초 뒤 선로와 열차가 걷힌다. 무장 열차(trainId)가 선로 위를 초당 trainSpeed 로 오가며 제 무기로 쏜다
 *   (열차는 실제 유닛이라 부서질 수 있다. 부서지면 그 선로에는 열차가 없다).
 *   선로 곁(buffWidth)의 내 병력은 이동 속도 +speedBuff.
 * - 기본 특성 「증기 정비」: steamRepair 스탯이 있는 병력은 선로에서 REPAIR_REACH(+steamReach) 안에 있으면 초당 최대 체력의 그 비율만큼 고쳐진다.
 * - 궁극기 「폭주 기관차」는 ultRun.ts (runawayTrain).
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { addShake, emit, sound } from './fx';
import { keyedBuff } from './fear';
import { parkTrain, railGuard, railSpeedOn, trainDocTick, trainSpeedMul } from './locoDoc';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import type { BattleState, CommanderMechanic, MechanicOwner, RailTrack, UnitState, Vec2 } from './types';

export type RailMech = Extract<CommanderMechanic, { type: 'railway' }>;

/** 선로 곁 강화·정비를 다시 거는 간격(초) */
export const RAIL_EVERY = 0.25;
/** 증기 정비가 닿는 기본 거리 */
export const REPAIR_REACH = 150;
/** 선로 곁 강화 버프 이름 */
export const RAIL_BUFF = 'lcRail';
/** 너무 짧은 선로는 깔지 않는다 */
export const RAIL_MIN = 120;
/** 석탄빛 · 증기빛 · 불티 */
export const COAL = '#ff9a3c';
export const STEAM = '#e8e4dc';
export const EMBER = '#ffcf7a';

const OWNERS: MechanicOwner[] = ['player', 'allyAI'];

export function railMech(s: BattleState, who: MechanicOwner): RailMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'railway' ? m : null;
}

/** 지금 깔려 있는 선로 (걷혔으면 null) */
export function trackOf(s: BattleState, who: MechanicOwner = 'player'): RailTrack | null {
  const t = s.rails?.[who];
  return t && t.until > s.time ? t : null;
}

/** 선로 위를 오가는 열차 (부서졌거나 없으면 null) */
export function trainOf(s: BattleState, who: MechanicOwner = 'player'): UnitState | null {
  const t = trackOf(s, who);
  if (!t || t.trainUid === null) return null;
  const u = s.units.find((x) => x.uid === t.trainUid);
  return u && u.hp > 0 ? u : null;
}

/** 점 p 에서 선분 ab 까지 거리의 제곱 */
export function railDist2(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  let t = l > 0 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = a.x + dx * t - p.x, y = a.y + dy * t - p.y;
  return x * x + y * y;
}

/** 두 점을 지도 안으로 넣고, maxLength 보다 길면 a 에서 b 쪽으로 maxLength 에서 자른다 */
export function clampTrack(a: Vec2, b: Vec2, maxLength: number, width: number, height: number): { a: Vec2; b: Vec2; clamped: boolean } {
  const fit = (p: Vec2) => ({ x: Math.max(10, Math.min(width - 10, p.x)), y: Math.max(10, Math.min(height - 10, p.y)) });
  const A = fit(a);
  let B = fit(b);
  const d = Math.hypot(B.x - A.x, B.y - A.y);
  let clamped = false;
  if (d > maxLength) {
    const k = maxLength / d;
    B = { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k };
    clamped = true;
  }
  return { a: A, b: B, clamped };
}

/** 첫 점(시작점)을 놓을 수 있는가: 충전이 찼고, 아군 곁이고, 막힌 땅이 아니다 */
export function railStartValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = railMech(s, who);
  if (!m || mstate(s, who).charge < 1) return false;
  const { width, height } = ctx.mission.map;
  if (pos.x < 0 || pos.y < 0 || pos.x > width || pos.y > height) return false;
  const nav = navOf(ctx.mission);
  if (nav && blockedAt(nav, pos)) return false;
  return nearFriendly(s, ctx, pos, m.maxDistance, who);
}

/** 옛 선로의 열차를 걷는다 */
function liftTrain(s: BattleState, t: RailTrack | undefined): void {
  if (!t || t.trainUid === null) return;
  const u = s.units.find((x) => x.uid === t.trainUid && x.hp > 0);
  if (u) { u.hp = 0; emit(s, 'smoke', u.pos, STEAM, { count: 4, speed: 30, life: 1.2, size: 14, drag: 1 }); }
  t.trainUid = null;
}

export type LayResult = { ok: true; length: number; clamped: boolean } | { ok: false; reason: 'none' | 'charge' | 'range' };

/** 선로를 깐다 (a → b). 옛 선로는 걷힌다 */
export function layTrack(s: BattleState, ctx: BattleCtx, a: Vec2, b: Vec2, who: MechanicOwner = 'player'): LayResult {
  const m = railMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!railStartValid(s, ctx, a, who)) return { ok: false, reason: 'range' };
  const { width, height } = ctx.mission.map;
  const c = clampTrack(a, b, m.maxLength, width, height);
  const len = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
  if (len < RAIL_MIN) return { ok: false, reason: 'range' };
  const rails = (s.rails ??= {});
  liftTrain(s, rails[who]);
  const until = s.time + m.duration;
  const train = spawnUnit(s, m.trainId, 'player', who, { ...c.a }, { type: 'idle' });
  const dir = Math.atan2(c.b.y - c.a.y, c.b.x - c.a.x);
  if (train) { train.expireAt = until; train.facing = dir; train.turretAngle = dir; }
  rails[who] = { id: s.nextId++, a: c.a, b: c.b, until, trainUid: train?.uid ?? null, at: 0, heading: 1, next: s.time };
  st.charge = 0;
  st.railFrom = undefined;
  st.railFullAt = undefined;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  // 침목이 깔리는 흙먼지와 기적 소리
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    emit(s, 'smoke', { x: c.a.x + (c.b.x - c.a.x) * k, y: c.a.y + (c.b.y - c.a.y) * k }, '#8a7a66', { count: 1, speed: 20, life: 0.9, size: 12, drag: 1.5 });
  }
  emit(s, 'smoke', c.a, STEAM, { count: 5, speed: 40, life: 1.4, size: 16, drag: 1 });
  addShake(s, 0.08);
  sound(s, 'ready');
  return { ok: true, length: len, clamped: c.clamped };
}

export type RailPick = { ok: true; pending: true } | LayResult;

/**
 * 조준에서 한 번 누를 때: 시작점이 없으면 시작점을 정하고(pending), 있으면 그 점까지 선로를 깐다.
 * 끌어서 두 점을 한 번에 줄 때는 layTrack 을 바로 부른다.
 */
export function pickRail(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): RailPick {
  const m = railMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!st.railFrom) {
    if (!railStartValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
    st.railFrom = { x: pos.x, y: pos.y };
    emit(s, 'ring', pos, COAL, { life: 0.6, size: 40 });
    return { ok: true, pending: true };
  }
  const from = st.railFrom;
  // 실패해도 시작점은 남긴다 (조준을 그만두면 화면이 지운다)
  return layTrack(s, ctx, from, pos, who);
}

/** 매 틱 (mechanics.updateMechanicsTick): 열차를 선로 위로 옮기고, RAIL_EVERY 초마다 선로 곁 강화·정비 */
export function updateRailway(s: BattleState, ctx: BattleCtx, m: RailMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  if (st.charge >= 1 && st.railFullAt === undefined) st.railFullAt = s.time;
  const rails = s.rails;
  const t = rails?.[who];
  if (!t) return;
  if (t.until <= s.time) {
    liftTrain(s, t);
    delete rails![who];
    return;
  }
  // 열차: 선로 위를 오간다 (끝에 닿으면 돌아선다)
  const len = Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y) || 1;
  const train = t.trainUid !== null ? s.units.find((u) => u.uid === t.trainUid) : undefined;
  if (!train || train.hp <= 0) t.trainUid = null;
  else {
    const speed = m.trainSpeed * trainSpeedMul(s, who); // 로코 「돌격 열차」 교리: 더 빨리
    if (!parkTrain(s, who, t, speed, len, dt)) { // 로코 「열차포」 교리: 한가운데로 가서 선다
      if (t.heading === 0) t.heading = 1;
      t.at += (t.heading * speed * dt) / len;
      if (t.at >= 1) { t.at = 1; t.heading = -1; emit(s, 'smoke', t.b, STEAM, { count: 2, speed: 30, life: 1, size: 10, drag: 1 }); }
      else if (t.at <= 0) { t.at = 0; t.heading = 1; emit(s, 'smoke', t.a, STEAM, { count: 2, speed: 30, life: 1, size: 10, drag: 1 }); }
    }
    const dx = (t.b.x - t.a.x) / len, dy = (t.b.y - t.a.y) / len;
    train.pos.x = t.a.x + (t.b.x - t.a.x) * t.at;
    train.pos.y = t.a.y + (t.b.y - t.a.y) * t.at;
    train.vel.x = dx * t.heading * speed; train.vel.y = dy * t.heading * speed;
    if (t.heading !== 0) train.facing = Math.atan2(dy * t.heading, dx * t.heading);
    train.path = undefined;
    trainDocTick(s, ctx, who, t, train);
    // 굴뚝 연기 (가끔)
    if (Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4)) emit(s, 'smoke', train.pos, '#5b5650', { count: 1, speed: 25, life: 1.3, size: 9, drag: 1 });
  }
  if (s.time < t.next) return;
  t.next = s.time + RAIL_EVERY;
  railPulse(s, m, who, t);
}

/** 선로 곁 강화(이동 속도)와 증기 정비 한 번 (RAIL_EVERY 초 몫) */
function railPulse(s: BattleState, m: RailMech, who: MechanicOwner, t: RailTrack): void {
  const x0 = Math.min(t.a.x, t.b.x), x1 = Math.max(t.a.x, t.b.x), y0 = Math.min(t.a.y, t.b.y), y1 = Math.max(t.a.y, t.b.y);
  const pad = Math.max(m.buffWidth, REPAIR_REACH + 200);
  const speedOn = railSpeedOn(s, who);
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || u.uid === t.trainUid) continue;
    const { x, y } = u.pos;
    if (x < x0 - pad || x > x1 + pad || y < y0 - pad || y > y1 + pad) continue;
    const d2 = railDist2(u.pos, t.a, t.b);
    // 선로 위·곁: 이동 속도 + (붙박이·시설 제외)
    const w = m.buffWidth + u.radius;
    railGuard(s, who, u, d2, RAIL_EVERY * 2 + 0.05); // 로코 「열차포」 교리: 선로 곁 받는 피해 감소
    if (speedOn && d2 <= w * w && u.stats.moveSpeed > 0 && !unitById.get(u.defId)?.tags.includes('structure')) {
      keyedBuff(s, u, RAIL_BUFF, RAIL_EVERY * 2 + 0.05, [{ stat: 'moveSpeed', op: 'mul', value: m.speedBuff }]);
    }
    // 증기 정비
    const rate = u.stats.steamRepair ?? 0;
    if (rate > 0 && u.hp < u.stats.maxHp) {
      const r = REPAIR_REACH + (u.stats.steamReach ?? 0) + u.radius;
      if (d2 <= r * r) {
        u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * rate * RAIL_EVERY);
        if ((u.uid + Math.floor(s.time * 4)) % 9 === 0) emit(s, 'smoke', u.pos, STEAM, { count: 1, speed: 18, life: 0.8, size: 5, drag: 1.2 });
      }
    }
  }
  // 열차도 제 선로 위에서 고쳐진다 (기관사의 정비)
  const train = t.trainUid !== null ? s.units.find((u) => u.uid === t.trainUid && u.hp > 0) : undefined;
  if (train && (train.stats.steamRepair ?? 0) > 0 && train.hp < train.stats.maxHp) {
    train.hp = Math.min(train.stats.maxHp, train.hp + train.stats.maxHp * (train.stats.steamRepair ?? 0) * RAIL_EVERY);
  }
}

/** 화면·봇용: 선로 곁(reach)의 적 수 */
export function foesNearTrack(s: BattleState, who: MechanicOwner, reach: number): number {
  const t = trackOf(s, who);
  if (!t) return 0;
  let n = 0;
  for (const f of s.units) if (f.side === 'enemy' && f.hp > 0 && railDist2(f.pos, t.a, t.b) <= (reach + f.radius) ** 2) n++;
  return n;
}

/** 두 점 사이 거리 */
export const railLength = (t: { a: Vec2; b: Vec2 }): number => Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y);

/** 그림용: 선로를 가질 수 있는 쪽 */
export const RAIL_OWNERS = OWNERS;
