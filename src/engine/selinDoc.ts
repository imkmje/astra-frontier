/**
 * 셀린 교리 (플레이어 주력만, AI 아군 셀린은 기본 패시브 「재생 조직」).
 * 셋 다 수정자가 없어서 교리를 끼우면 재생 조직(초당 1% 회복)이 저절로 꺼진다. 규칙은 엔진이 s.selDoc 으로 갈라 처리한다.
 * - 고치 재생 (sel_docPredation): 생체 병력의 체력이 COCOON_AT 아래로 떨어지면(쓰러질 한 방이어도) SEL_COCOON_SEC 초 동안 고치가 된다.
 *   고치 속에서는 맞지 않고(무적), 움직이거나 쏘지 못하며, 그동안 최대 체력의 COCOON_HEAL 을 되찾는다. 한 병력은 SEL_COCOON_AGAIN 초에 한 번만.
 *   적은 고치를 표적으로 고르지 않는다 (봇 대전: 고르게 두면 맞지 않는 고치가 적을 붙잡아 기지가 거의 깎이지 않았다 — 봉인 도관 기지 60% → 99%).
 *   잠깐 사는 소환물(새끼 군체충 등)은 고치가 되지 않는다.
 *   고치 그림은 생체량 변이의 고치(morph.ts · units3d CocoonLayer)를 그대로 쓴다.
 * - 급성 변이 (sel_docSwarm): 회복이 없는 대신 생체량(변이 게이지)이 SURGE_MUL 배 빨리 쌓인다.
 * - 포식 재생 (sel_docSymbiosis): 평소 회복이 없다. 적을 쓰러뜨린 생체 병력이 최대 체력의 FEAST_HEAL 을 되찾고
 *   (처음 30% 로는 봉인 도관(어려움) 승률이 기본보다 크게 낮아 45% 로 올렸다 — 봇 대전)
 *   FEAST_SEC 초 동안 이동 속도 +FEAST_SPEED, 공격 속도 +FEAST_HASTE.
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { keyedBuff } from './fear';
import type { BattleState, UnitState } from './types';
import { SEL_COCOON_KEY, SEL_COCOON_SEC, regenCocoonOf } from './types';

export type SelDoc = 'cocoon' | 'surge' | 'feast';
export const SEL_DOC_OF: Record<string, SelDoc> = { sel_docPredation: 'cocoon', sel_docSwarm: 'surge', sel_docSymbiosis: 'feast' };

/* ── 고치 재생 ── */
/** 체력이 이 비율 아래로 떨어지면 고치가 된다 */
export const COCOON_AT = 0.25;
/** 고치 속에서 되찾는 체력 (최대 체력 비율, SEL_COCOON_SEC 초에 걸쳐) */
export const COCOON_HEAL = 0.5;
/** 한 병력이 다시 고치가 되기까지(초) */
export const SEL_COCOON_AGAIN = 40;
/** 쓰러질 한 방도 고치로 받아 내는가 */
export const COCOON_LETHAL = true;
export { SEL_COCOON_SEC };
const COCOON_COLOR = '#c58cff';

/* ── 급성 변이 ── */
export const SURGE_MUL = 2;

/* ── 포식 재생 ── */
export const FEAST_HEAL = 0.45;
export const FEAST_SEC = 3;
export const FEAST_SPEED = 0.3;
export const FEAST_HASTE = 0.15;
export const FEAST_KEY = 'selFeast';
const FEAST_COLOR = '#9cff6a';

const isBio = (u: UnitState) => unitById.get(u.defId)?.tags.includes('bio') ?? false;
/** 고치가 될 수 있는 병력: 생체이고, 잠깐 사는 소환물(새끼 군체충·소환 추적충 등)이 아니다 */
const cocoonable = (u: UnitState) => {
  const d = unitById.get(u.defId);
  return !!d?.tags.includes('bio') && d.lifetime === undefined && u.expireAt === undefined && !u.echo;
};
const selStats = (s: BattleState) => (s.selStats ??= { cocoons: 0, feasts: 0 });

/** 고치 재생 중인가 (적이 표적으로 고르지 않는다: combat.findNearestEnemy) */
export const inRegenCocoon = (s: BattleState, u: UnitState): boolean => u.selCocoonAt !== undefined && s.time - u.selCocoonAt < SEL_COCOON_SEC;

/** 이 피해(dmg)를 받으면 고치가 되는가: 그렇다면 고치로 감싸고 true (damageUnit 이 남은 처리를 건너뛴다) */
export function cocoonCatch(s: BattleState, u: UnitState, dmg: number): boolean {
  if (u.controller !== 'player' || u.hp - dmg >= u.stats.maxHp * COCOON_AT) return false;
  if (!COCOON_LETHAL && u.hp - dmg <= 0) return false;
  if (u.selCocoonAt !== undefined && s.time - u.selCocoonAt < SEL_COCOON_AGAIN) return false;
  if (!cocoonable(u) || regenCocoonOf(u, s.time) >= 0) return false;
  u.hp = Math.max(1, u.hp - dmg);
  u.selCocoonAt = s.time;
  u.invulnUntil = Math.max(u.invulnUntil ?? 0, s.time + SEL_COCOON_SEC);
  u.buffs.push({ key: SEL_COCOON_KEY, since: s.time, until: s.time + SEL_COCOON_SEC, modifiers: [] });
  u.vel.x = 0; u.vel.y = 0;
  u.hitFlash = 0.12;
  // 고치를 노리던 적은 다른 표적을 찾는다 (고치가 적의 화력을 붙잡아 두는 미끼가 되지 않게)
  for (const e of s.units) if (e.targetUid === u.uid) { e.targetUid = null; e.retargetAt = 0; }
  selStats(s).cocoons++;
  emit(s, 'ring', u.pos, COCOON_COLOR, { life: 0.5, size: u.radius * 3.4 });
  emit(s, 'smoke', u.pos, '#5a3a6e', { count: 4, speed: 40, life: 1, size: u.radius * 0.8, drag: 1 });
  return true;
}

/** 고치 속 병력이 체력을 되찾고, 고치가 갈라지면 깨어난다 (매 틱, mechanics.updateMechanicsTick) */
export function updateRegenCocoons(s: BattleState, dt: number): void {
  for (const u of s.units) {
    if (u.hp <= 0 || u.selCocoonAt === undefined || s.time - u.selCocoonAt > SEL_COCOON_SEC + dt) continue;
    const age = s.time - u.selCocoonAt;
    if (age <= SEL_COCOON_SEC) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * COCOON_HEAL * dt / SEL_COCOON_SEC);
    // 깨어나는 순간: 껍질이 튀고 새 살이 빛난다
    if (age >= SEL_COCOON_SEC && age - dt < SEL_COCOON_SEC) {
      emit(s, 'spark', u.pos, '#d9a8ff', { count: 8, speed: 120, life: 0.45, size: 2.6, drag: 2 });
      emit(s, 'ring', u.pos, FEAST_COLOR, { life: 0.45, size: u.radius * 3.2 });
    }
  }
}

/** 급성 변이: 생체량이 쌓이는 배율 */
export const biomassMul = (s: BattleState, who: 'player' | 'allyAI'): number => (who === 'player' && s.selDoc === 'surge' ? SURGE_MUL : 1);

/** 포식 재생: 쓰러진 적(dead)을 마지막으로 친 생체 병력이 체력을 되찾고 잠깐 빨라진다 */
export function feastOnKill(s: BattleState, dead: UnitState): void {
  const uid = dead.lastAttacker;
  if (uid === undefined || uid === null || uid < 0) return;
  const a = s.units.find((x) => x.uid === uid);
  if (!a || a.hp <= 0 || a.controller !== 'player' || !isBio(a)) return;
  a.hp = Math.min(a.stats.maxHp, a.hp + a.stats.maxHp * FEAST_HEAL);
  keyedBuff(s, a, FEAST_KEY, FEAST_SEC, [{ stat: 'moveSpeed', op: 'mul', value: FEAST_SPEED }, { stat: 'attackCooldown', op: 'mul', value: -FEAST_HASTE }]);
  selStats(s).feasts++;
  emit(s, 'spark', a.pos, FEAST_COLOR, { count: 6, speed: 70, life: 0.4, size: 2.4, drag: 2 });
  emit(s, 'ring', a.pos, FEAST_COLOR, { life: 0.45, size: a.radius * 3.6 });
}
