/**
 * 로코 교리 (플레이어 주력만, AI 아군 로코는 기본 패시브 「증기 정비」).
 * 기본 패시브는 수정자(steamRepair)뿐이라 교리를 끼우면 증기 정비는 저절로 꺼진다.
 * - 열차포 (lc_docWide): 무장 열차가 오가지 않고 선로 한가운데로 가 멈춰 서서 포대가 된다(사거리 ×BAT_RANGE).
 *   선로 곁(BAT_REACH)의 내 병력은 받는 피해 -BAT_GUARD. 대신 선로 곁 이동 속도 증가가 없다.
 * - 돌격 열차 (lc_docArmored): 무장 열차가 쏘지 않고 RAM_SPEED 배 빠르게 달리며 앞을 막는 적을 들이받는다.
 *   몸 둘레 RAM_REACH 안의 적에게 RAM_DMG 피해, 선로 옆으로 RAM_PUSH 밀치고 RAM_STUN 초 넘어뜨린다(보스·시설은 피해만).
 *   같은 적은 RAM_AGAIN 초에 한 번만.
 * - 수송 열차 (lc_docExpress): 선로가 깔려 있으면 새로 뽑은 병력이 기지가 아니라 선로의 먼 끝(기지에서 먼 쪽)에서 내린다.
 *   내린 병력은 FERRY_SEC 초 받는 피해 -FERRY_GUARD. 기지 둘레 FERRY_HOME_R 에 적이 FERRY_FOES 기 넘게 오면 기지에서 내린다. 증기 정비는 그대로 남는다(수정자).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { navOf, blockedAt } from './nav';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import type { BattleState, Id, MechanicOwner, RailTrack, StatModifier, UnitState, Vec2 } from './types';

export const DOC_BATTERY = 'lc_docWide';
export const DOC_RAM = 'lc_docArmored';
export const DOC_FERRY = 'lc_docExpress';

export type LcDoc = 'battery' | 'ram' | 'ferry';
const DOC_OF: Record<string, LcDoc> = { [DOC_BATTERY]: 'battery', [DOC_RAM]: 'ram', [DOC_FERRY]: 'ferry' };
/** 지금 끼운 로코 교리 (주력이 로코가 아니거나 기본 패시브면 null) */
export function lcDoctrine(s: BattleState): LcDoc | null {
  return s.loadout.mainCommanderId === 'loco' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const lcDocOf = (s: BattleState, who: MechanicOwner): LcDoc | null => (who === 'player' ? lcDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 열차포 ── */
export const BAT_RANGE = 1.5;
export const BAT_REACH = 150;
export const BAT_GUARD = 0.1;
const BAT_KEY = 'lcBattery';
const GUARD_KEY = 'lcGuard';
const BAT_MODS: StatModifier[] = [{ stat: 'attackRange', op: 'mul', value: BAT_RANGE - 1 }];
const GUARD_MODS: StatModifier[] = [{ stat: 'damageTaken', op: 'mul', value: -BAT_GUARD }];

/* ── 돌격 열차 ── */
export const RAM_SPEED = 1.6;
export const RAM_REACH = 18;
export const RAM_DMG = 130;
export const RAM_PUSH = 60;
export const RAM_STUN = 0.5;
export const RAM_AGAIN = 1.5;

/** 열차 속도 배율 (railway.updateRailway) */
export function trainSpeedMul(s: BattleState, who: MechanicOwner): number {
  return lcDocOf(s, who) === 'ram' ? RAM_SPEED : 1;
}

/**
 * railway.updateRailway 의 열차 이동 대신 (열차포): 한가운데(0.5)로 가서 선다. 다 섰으면 true.
 * 오가는 열차가 아니면 false 를 돌려 평소대로 움직이게 한다.
 */
export function parkTrain(s: BattleState, who: MechanicOwner, t: RailTrack, speed: number, len: number, dt: number): boolean {
  if (lcDocOf(s, who) !== 'battery') return false;
  const d = 0.5 - t.at;
  const stepK = (speed * dt) / len;
  if (Math.abs(d) <= stepK) { t.at = 0.5; t.heading = 0; }
  else { t.heading = d > 0 ? 1 : -1; t.at += t.heading * stepK; }
  return true;
}

/** 매 틱 열차 곁 일 (열차포 강화 · 돌격 열차 들이받기) */
export function trainDocTick(s: BattleState, ctx: BattleCtx, who: MechanicOwner, t: RailTrack, train: UnitState): void {
  const doc = lcDocOf(s, who);
  if (doc === 'battery') {
    if (t.heading === 0) {
      keyedBuff(s, train, BAT_KEY, 0.3, BAT_MODS);
      // 멈춰 선 기관차가 김을 뿜는다
      if (Math.floor(s.time * 1.5) !== Math.floor((s.time - 1 / 30) * 1.5)) emit(s, 'smoke', train.pos, '#e8e4dc', { count: 2, speed: 30, life: 1.4, size: 12, drag: 1 });
    }
    return;
  }
  if (doc !== 'ram') return;
  train.cooldown = Math.max(train.cooldown, 0.5); // 쏘지 않는다
  const reach = train.radius + RAM_REACH;
  const dx = t.b.x - t.a.x, dy = t.b.y - t.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // 선로 옆 방향
  const nav = navOf(ctx.mission);
  let hits = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    const ex = e.pos.x - train.pos.x, ey = e.pos.y - train.pos.y;
    if (ex * ex + ey * ey > (reach + e.radius) ** 2) continue;
    if (e.ramHitAt !== undefined && s.time - e.ramHitAt < RAM_AGAIN) continue;
    e.ramHitAt = s.time;
    const def = unitById.get(e.defId);
    damageUnit(s, ctx, e, RAM_DMG, train.uid, 4);
    hits++;
    if (e.hp > 0 && def && !def.tags.includes('boss') && !def.tags.includes('structure') && def.stats.moveSpeed > 0) {
      const side = ex * nx + ey * ny >= 0 ? 1 : -1;
      const to = { x: e.pos.x + nx * side * RAM_PUSH, y: e.pos.y + ny * side * RAM_PUSH };
      if (!nav || !blockedAt(nav, to)) { e.pos = to; e.path = undefined; }
      e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + RAM_STUN);
      e.vel.x = 0; e.vel.y = 0;
    }
    emit(s, 'debris', e.pos, '#8a7a66', { count: 4, speed: 140, life: 0.5, size: 2.5, dir: Math.atan2(ny, nx) * (ex * nx + ey * ny >= 0 ? 1 : -1), spread: 1.2 });
    emit(s, 'spark', e.pos, '#ffcf7a', { count: 5, speed: 160, life: 0.3, size: 2.2 });
  }
  if (hits) { sound(s, 'boomSmall', train.pos); tally(s, 'ram', hits); }
}

/** railway.railPulse: 선로 곁 이동 속도 강화를 거는가 (열차포는 걸지 않는다) */
export function railSpeedOn(s: BattleState, who: MechanicOwner): boolean {
  return lcDocOf(s, who) !== 'battery';
}

/** railway.railPulse: 열차포 — 선로 곁 병력 받는 피해 감소 (d2 는 선로까지 거리 제곱) */
export function railGuard(s: BattleState, who: MechanicOwner, u: UnitState, d2: number, sec: number): void {
  if (lcDocOf(s, who) !== 'battery') return;
  const r = BAT_REACH + u.radius;
  if (d2 <= r * r) keyedBuff(s, u, GUARD_KEY, sec, GUARD_MODS);
}

/* ── 수송 열차 ── */
/** mechanics.tryDropProduced: 선로가 있으면 먼 끝에서 내린다. 내렸으면 true */
/** 기지 둘레 이만큼 안에 적이 FERRY_FOES 기 이상이면 새 병력은 기지에서 내려 기지를 지킨다 */
export const FERRY_HOME_R = 650;
export const FERRY_FOES = 2;
/** 내린 병력이 이만큼(초) 증기에 싸여 덜 다친다 */
export const FERRY_SEC = 10;
export const FERRY_GUARD = 0.3;
export function ferryProduced(s: BattleState, unitId: Id, who: MechanicOwner, home: Vec2 | undefined, t: RailTrack | null): boolean {
  if (lcDocOf(s, who) !== 'ferry' || !t) return false;
  if (home) {
    let n = 0;
    for (const e of s.units) if (e.side === 'enemy' && e.hp > 0 && (e.pos.x - home.x) ** 2 + (e.pos.y - home.y) ** 2 <= FERRY_HOME_R ** 2 && ++n >= FERRY_FOES) return false;
  }
  const far = !home || (t.a.x - home.x) ** 2 + (t.a.y - home.y) ** 2 > (t.b.x - home.x) ** 2 + (t.b.y - home.y) ** 2 ? t.a : t.b;
  const near = far === t.a ? t.b : t.a;
  const len = Math.hypot(far.x - near.x, far.y - near.y) || 1;
  // 끝에서 조금 안쪽, 선로 옆으로
  const k = Math.min(1, 40 / len);
  const at = { x: far.x + (near.x - far.x) * k + randRange(s, -25, 25), y: far.y + (near.y - far.y) * k + randRange(s, -25, 25) };
  const u = spawnUnit(s, unitId, 'player', who, at);
  if (!u) return false;
  keyedBuff(s, u, 'lcFerry', FERRY_SEC, [{ stat: 'damageTaken', op: 'mul', value: -FERRY_GUARD }]);
  emit(s, 'smoke', at, '#e8e4dc', { count: 4, speed: 40, life: 1.1, size: 12, drag: 1.2 });
  emit(s, 'ring', at, '#ff9a3c', { life: 0.45, size: u.radius * 3 });
  if (who === 'player' && s.rally) u.order = { type: 'attackMove', pos: { x: s.rally.x + randRange(s, -30, 30), y: s.rally.y + randRange(s, -30, 30) } };
  tally(s, 'ferry');
  return true;
}
