/**
 * 이그나 교리 (플레이어 주력만. 이그나는 AI 아군과 겹칠 수 없어서, 적에게 붙은 화상은 모두 내 쪽 불이다).
 * 기본 패시브 「달군 쇠」는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 규칙은 화상(combat.applyBurn·tickBurn)에 붙는다.
 * - 열기 장막 (ign_docBellows): 화상 입은 적은 겹마다 이동 속도 -SMOTHER_SLOW, 공격 간격 +SMOTHER_ATK.
 *   그 대신 화상 5겹으로 쓰러진 적이 터지지 않는다 (불이 곁으로 옮지 않는다).
 * - 들불 (ign_docSpread): WILD_MIN 겹 이상 타는 적은 WILD_EVERY 초마다 곁(WILD_R)의 적 하나(겹이 가장 적은 것)에게 화상 1겹을 옮긴다.
 *   그 대신 화상이 빨리 꺼진다 (다시 맞지 않으면 BURN_TIME → WILD_TIME 초).
 * - 쇠 녹이기 (ign_docAnvil): 화상 겹마다 적 장갑 -MELT_ARMOR, 받는 피해 +MELT_TAKEN. 그 대신 화상 피해 자체는 MELT_BURN 배.
 */
import { emit } from './fx';
import type { BattleState, UnitState } from './types';

export type IgnDoc = 'smother' | 'wild' | 'melt';
const DOC_OF: Record<string, IgnDoc> = { ign_docBellows: 'smother', ign_docSpread: 'wild', ign_docAnvil: 'melt' };
/** 지금 끼운 이그나 교리 (주력이 이그나가 아니거나 기본 패시브면 null) */
export function ignDoctrine(s: BattleState): IgnDoc | null {
  if (s.loadout.mainCommanderId !== 'igna') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}

/* ── 열기 장막 ── */
export const SMOTHER_SLOW = 0.06;
export const SMOTHER_ATK = 0.06;
const SMOKE = '#4a3f38';

/* ── 들불 ── */
export const WILD_MIN = 3;
export const WILD_EVERY = 1;
export const WILD_R = 90;
export const WILD_TIME = 2;

/* ── 쇠 녹이기 ── */
export const MELT_ARMOR = 1;
export const MELT_TAKEN = 0.04;
export const MELT_BURN = 0.5;
const MOLTEN = '#ffe08a';

/** 화상이 꺼지기까지(초): 들불이면 짧다 */
export const burnTimeFor = (s: BattleState, u: UnitState, base: number): number => (u.side === 'enemy' && ignDoctrine(s) === 'wild' ? WILD_TIME : base);

/** 화상 틱 피해 배율 (쇠 녹이기: 줄어든다) */
export const burnDamageMul = (s: BattleState, u: UnitState): number => (u.side === 'enemy' && ignDoctrine(s) === 'melt' ? MELT_BURN : 1);

/** 5겹으로 쓰러진 적이 터지는가 (열기 장막: 터지지 않는다) */
export const burnPops = (s: BattleState, u: UnitState): boolean => !(u.side === 'enemy' && ignDoctrine(s) === 'smother');

/** 열기 장막: 불타는 적이 쏜 뒤 다음 공격까지 늘어나는 배율 (combat.fire) */
export function smotherCooldownMul(s: BattleState, u: UnitState, stacks: number): number {
  if (stacks <= 0 || u.side !== 'enemy' || ignDoctrine(s) !== 'smother') return 1;
  return 1 / (1 - SMOTHER_ATK * stacks); // 공격 속도가 그만큼 준다 (5겹이면 -30%)
}

/** 쇠 녹이기: 녹은 장갑 (combat.damageUnit 에서 장갑에서 뺀다) · 받는 피해 배율 */
export function meltArmor(s: BattleState, u: UnitState, stacks: number): number {
  return stacks > 0 && u.side === 'enemy' && ignDoctrine(s) === 'melt' ? MELT_ARMOR * stacks : 0;
}
export function meltTaken(s: BattleState, u: UnitState, stacks: number): number {
  return stacks > 0 && u.side === 'enemy' && ignDoctrine(s) === 'melt' ? 1 + MELT_TAKEN * stacks : 1;
}

/** applyBurn 뒤: 쇠 녹이기로 5겹이 막 찬 적은 쇳물빛으로 번쩍인다 */
export function onBurnStack(s: BattleState, u: UnitState, before: number, after: number): void {
  if (after >= 5 && before < 5 && u.side === 'enemy' && ignDoctrine(s) === 'melt') {
    emit(s, 'ring', u.pos, MOLTEN, { life: 0.35, size: u.radius * 2.8 });
    emit(s, 'spark', u.pos, '#fff2c8', { count: 4, speed: 70, life: 0.35, size: 2.2 });
  }
}

/**
 * 화상 틱마다 (combat.tickBurn, BURN_TICK 초마다). 돌려주는 값: 들불이 옮겨 붙을 적 (없으면 null)
 * - 열기 장막: 겹만큼 느려지고 짙은 연기가 오른다
 * - 쇠 녹이기: 4겹 이상이면 쇳물 방울이 듣는다
 * - 들불: WILD_EVERY 초마다 곁의 적 하나를 고른다 (불을 붙이는 건 combat 쪽)
 */
export function onBurnTick(s: BattleState, u: UnitState, n: number): UnitState | null {
  if (u.side !== 'enemy') return null;
  const doc = ignDoctrine(s);
  if (!doc) return null;
  if (doc === 'smother') {
    if (u.stats.moveSpeed > 0) {
      const f = Math.max(0, 1 - SMOTHER_SLOW * n);
      const cur = s.time < u.slowUntil ? u.slowFactor : 1;
      if (cur > f) u.slowFactor = f;
      if (cur >= f) u.slowUntil = Math.max(u.slowUntil, s.time + 0.55);
    }
    if (n >= 3 && (u.uid + Math.floor(s.time * 2)) % 2 === 0) emit(s, 'smoke', u.pos, SMOKE, { count: 1, speed: 18, life: 1.1, size: u.radius * 0.7, dir: -Math.PI / 2, spread: 0.8, drag: 1 });
    return null;
  }
  if (doc === 'melt') {
    if (n >= 4) emit(s, 'spark', u.pos, MOLTEN, { count: 1, speed: 25, life: 0.5, size: 2.4, dir: Math.PI / 2, spread: 0.6 });
    return null;
  }
  // 들불
  if (n < WILD_MIN || s.time < (u.ignSpreadAt ?? 0)) return null;
  let best: UnitState | null = null;
  let bestN = Infinity, bestD = Infinity;
  const R = WILD_R;
  for (const o of s.units) {
    if (o === u || o.side !== 'enemy' || o.hp <= 0 || o.riftHeld) continue;
    const dx = o.pos.x - u.pos.x, dy = o.pos.y - u.pos.y;
    const r = R + o.radius;
    const d = dx * dx + dy * dy;
    if (d > r * r) continue;
    const on = o.burnUntil !== undefined && s.time < o.burnUntil ? (o.burnStacks ?? 0) : 0;
    if (on >= 5) continue;
    if (on < bestN || (on === bestN && d < bestD)) { best = o; bestN = on; bestD = d; }
  }
  if (!best) return null;
  u.ignSpreadAt = s.time + WILD_EVERY;
  // 불씨가 건너뛴다: 두 적 사이를 잇는 불똥 몇 점
  const dx = best.pos.x - u.pos.x, dy = best.pos.y - u.pos.y;
  for (let i = 1; i <= 3; i++) emit(s, 'ember', { x: u.pos.x + dx * i / 4, y: u.pos.y + dy * i / 4 }, i === 2 ? '#ffd24a' : '#ff7a2e', { count: 1, speed: 20, life: 0.35, size: 2.6 });
  return best;
}
