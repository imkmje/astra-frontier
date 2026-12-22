/**
 * 5.13 공포 (오연 · 종지기). 망령 가운데 오연만 죽은 이를 부리지 않고 산 것을 겁준다.
 * - 공포에 걸린 적은 fearUntil 까지 공격을 멈추고 fearFrom 에서 곧장 멀어진다 (simulation.updateUnitAI 가 fleeStep 을 부른다).
 * - 보스와 경로를 따라가는 적(열차·요격 웨이브·추격 표적)은 달아나지 않고 느려지며, 곧바로 겁먹는다 (5.47).
 *   경로·통과 집계·추격 목표가 깨지지 않게 경로 유닛의 명령은 건드리지 않는다.
 * - 시설(이동 속도 0)은 받지 않는다.
 * - 공포가 끝나면 FEAR_SHAKEN 초 동안 「겁먹음」: 받는 피해 +FEAR_SHAKEN_TAKEN (표식과 같은 받는 피해 버프).
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { refreshUnitStats } from './stats';
import { blockedAt, navOf } from './nav';
import type { BattleCtx } from './combat';
import type { BattleState, StatModifier, UnitState, Vec2 } from './types';

export const FEAR_COLOR = '#c9b6ff';
/** 공포가 끝난 뒤 겁먹음이 남는 시간(초)과 받는 피해 증가 */
export const FEAR_SHAKEN = 10;
export const FEAR_SHAKEN_TAKEN = 0.15;
/** 보스·경로 적이 공포 대신 느려지는 배율 */
export const FEAR_SLOW = 0.5;
export const SHAKEN_KEY = 'shaken';
/** 궁극기 백 번의 종소리: 공포 뒤에도 남는 받는 피해 증가 */
export const KNELL_KEY = 'knell';

export type FearKind = 'fear' | 'slow' | null;

/** 이 적이 공포에 어떻게 반응하는가: 달아남 / 느려짐(보스·경로) / 받지 않음(시설) */
export function fearKind(u: UnitState): FearKind {
  if (u.hp <= 0) return null;
  const tags = unitById.get(u.defId)?.tags ?? [];
  if (tags.includes('structure') || u.stats.moveSpeed <= 0) return null;
  if (tags.includes('boss') || tags.includes('train') || u.order.type === 'followPath' || u.tunnelTo || u.submergedUntil !== undefined) return 'slow';
  return 'fear';
}

export const isFeared = (s: BattleState, u: UnitState): boolean => u.fearUntil !== undefined && s.time < u.fearUntil;
export const isShaken = (s: BattleState, u: UnitState): boolean => u.buffs.some((b) => b.key === SHAKEN_KEY && b.until > s.time);
/** 공포나 겁먹음이 걸려 있는가 (오연 패시브 '종지기'가 더 세게 치는 적) */
export const dreadOn = (s: BattleState, u: UnitState): boolean => isFeared(s, u) || (u.buffs.length > 0 && isShaken(s, u));

/** 적 하나에 공포를 건다. 보스·경로 적은 slowSec 초 느려진다. 돌려주는 값: 어떻게 걸렸는가 */
export function applyFear(s: BattleState, u: UnitState, from: Vec2, sec: number, slowSec = sec): FearKind {
  const k = fearKind(u);
  if (!k || sec <= 0) return null;
  if (k === 'slow') {
    // 이미 더 세게 느려졌거나 묶여 있으면 그대로 둔다 (얼음·묶기를 늘이지 않게)
    if (!(s.time < u.slowUntil && u.slowFactor <= FEAR_SLOW)) { u.slowFactor = FEAR_SLOW; u.slowUntil = s.time + slowSec; }
    addTakenBuff(s, u, SHAKEN_KEY, FEAR_SHAKEN, FEAR_SHAKEN_TAKEN);
    emit(s, 'ring', u.pos, FEAR_COLOR, { life: 0.5, size: u.radius * 2.4 });
    return 'slow';
  }
  u.fearUntil = Math.max(u.fearUntil ?? 0, s.time + sec);
  u.fearFrom = { x: from.x, y: from.y };
  u.targetUid = null; u.targetPointId = null; u.chaseUid = null;
  u.path = undefined;
  emit(s, 'ring', u.pos, FEAR_COLOR, { life: 0.6, size: u.radius * 2.8 });
  return 'fear';
}

/** 이름 붙은 짧은 버프 (같은 key 는 겹치지 않고 시간만 늘린다) */
export function keyedBuff(s: BattleState, u: UnitState, key: string, sec: number, modifiers: StatModifier[]): void {
  const until = s.time + sec;
  const have = u.buffs.find((b) => b.key === key);
  if (have) { have.until = Math.max(have.until, until); return; }
  u.buffs.push({ key, until, modifiers });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

/** 받는 피해 버프 */
export function addTakenBuff(s: BattleState, u: UnitState, key: string, sec: number, taken: number): void {
  keyedBuff(s, u, key, sec, [{ stat: 'damageTaken', op: 'mul', value: taken }]);
}

/** 5.13 곡소리: 맞은 적의 공격력이 잠깐 준다 */
export const WEAKEN_KEY = 'weaken';
export function weakenUnit(s: BattleState, u: UnitState, amount: number, sec: number): void {
  if (u.hp <= 0) return;
  keyedBuff(s, u, WEAKEN_KEY, sec, [{ stat: 'attackDamage', op: 'mul', value: -amount }]);
}

/** 5.13 사슬: 달아나는(공포에 걸린) 적을 sec 초 묶는다 */
export function chainFeared(s: BattleState, u: UnitState, sec: number): boolean {
  if (!isFeared(s, u) || sec <= 0) return false;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
  u.vel.x = 0; u.vel.y = 0;
  emit(s, 'ring', u.pos, '#8a7a5a', { life: Math.min(1, sec), size: u.radius * 2.4 });
  return true;
}

/** 매 틱: 공포가 끝난 적은 겁먹음 */
export function updateFear(s: BattleState): void {
  for (const u of s.units) {
    if (u.fearUntil === undefined || u.hp <= 0 || s.time < u.fearUntil) continue;
    u.fearUntil = undefined; u.fearFrom = undefined;
    addTakenBuff(s, u, SHAKEN_KEY, FEAR_SHAKEN, FEAR_SHAKEN_TAKEN);
  }
}

/** 공포에 걸린 적의 한 걸음: 근원에서 곧장 멀어진다. 바위·지도 끝에 막히면 옆으로 틀어 본다 */
export function fleeStep(_s: BattleState, ctx: BattleCtx, u: UnitState, speed: number, dt: number, air: boolean): void {
  const from = u.fearFrom ?? u.pos;
  let dx = u.pos.x - from.x, dy = u.pos.y - from.y;
  if (dx * dx + dy * dy < 1) { dx = Math.cos(u.uid * 2.399); dy = Math.sin(u.uid * 2.399); }
  const base = Math.atan2(dy, dx);
  const nav = air ? null : navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  const look = Math.max(30, speed * 0.6);
  u.targetUid = null; u.targetPointId = null;
  for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
    const a = base + off;
    const cx = Math.cos(a), cy = Math.sin(a);
    const p = { x: u.pos.x + cx * look, y: u.pos.y + cy * look };
    if (p.x < 10 || p.y < 10 || p.x > width - 10 || p.y > height - 10) continue;
    if (nav && blockedAt(nav, p)) continue;
    u.vel.x = cx * speed; u.vel.y = cy * speed;
    u.pos.x += cx * speed * dt; u.pos.y += cy * speed * dt;
    return;
  }
  u.vel.x = 0; u.vel.y = 0;
}

/** 지도 전체 공포의 근원: 그 적에게 가장 가까운 내 병력 (없으면 기지) */
export function nearestDread(s: BattleState, u: UnitState, fallback: Vec2, side: UnitState['side'] = 'player'): Vec2 {
  let best = fallback, bd = (u.pos.x - fallback.x) ** 2 + (u.pos.y - fallback.y) ** 2;
  for (const p of s.units) {
    if (p.side !== side || p.hp <= 0) continue;
    const d = (u.pos.x - p.pos.x) ** 2 + (u.pos.y - p.pos.y) ** 2;
    if (d < bd) { bd = d; best = p.pos; }
  }
  return best;
}
