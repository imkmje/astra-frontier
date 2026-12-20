/**
 * 5.21 에반 (공생 · 잠식된 소대장).
 * - 잠식 탄: 에반의 병력(corrode 스탯)이 맞힌 적에게 잠식 겹이 쌓인다 (최대 CORRODE_MAX).
 *   가득 찬(10겹) 적은 누구에게 맞든 받는 피해 +CORRODE_VULN. CORRODE_DECAY 초 동안 다시 쌓이지 않으면 모두 사라진다. 보스도 쌓인다.
 * - 고유 장치 「결정화 연쇄」: 조준 없이 누른다. 잠식된 적이 모두 터져 겹 × perStack 피해를 받고,
 *   그 겹의 spreadRatio 만큼이 곁(spreadRadius)의 다른 적에게 번진다. 번진 겹은 이번에 터지지 않는다.
 * - 궁극기 「포자 폭풍의 기억」: 동안 잠식이 mul 배로 쌓이고, 잠식된 적이 쓰러지면 그 겹이 곁(pass)의 적에게 모두 옮는다.
 *   끝날 때 지도 위 잠식된 적이 모두 터진다 (결정화 연쇄와 같게).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import type { BattleState, CommanderMechanic, MechanicOwner, Side, UnitState } from './types';

export type ChainMech = Extract<CommanderMechanic, { type: 'crystalChain' }>;

/** 잠식 겹 상한 · 사라지기까지(초) · 가득 찬 적이 더 받는 피해 */
export const CORRODE_MAX = 10;
export const CORRODE_DECAY = 8;
export const CORRODE_VULN = 0.15;
/** 터질 때 보스가 받는 피해 배율 (보스 한 마리를 장치로 녹이지 않게) */
export const CORRODE_BOSS_MUL = 0.6;
/** 결정 호박빛 · 검은 갑각빛 */
export const AMBER = '#e0a040';
export const AMBER_LIGHT = '#ffd28a';

export function chainMech(s: BattleState, who: MechanicOwner): ChainMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'crystalChain' ? m : null;
}

/** 지금 쌓인 잠식 겹 (사라졌으면 0) */
export function corrodeStacks(s: BattleState, u: UnitState): number {
  const c = u.corrode;
  if (!c || c.n <= 0) return 0;
  if (s.time - c.at >= CORRODE_DECAY) { u.corrode = undefined; return 0; }
  return c.n;
}

/** 잠식이 가득 찼는가 (받는 피해 +15%) */
export const corrodeFull = (s: BattleState, u: UnitState): boolean => corrodeStacks(s, u) >= CORRODE_MAX - 1e-9;

/** 잠식 n 겹을 더 쌓는다 (최대 10). 사라질 때까지의 시간도 다시 센다 */
export function addCorrode(s: BattleState, u: UnitState, n: number): void {
  if (u.hp <= 0 || n <= 0) return;
  const before = corrodeStacks(s, u);
  const after = Math.min(CORRODE_MAX, before + n);
  u.corrode = { n: after, at: s.time };
  if (before < CORRODE_MAX - 1e-9 && after >= CORRODE_MAX - 1e-9) emit(s, 'spark', u.pos, AMBER, { count: 5, speed: 60, life: 0.4, size: 2.4 });
}

/** 포자 폭풍이 불고 있는가 */
export const stormOn = (s: BattleState): boolean => !!s.corrodeStorm && s.time < s.corrodeStorm.until;

/** combat.damageUnit 이 부른다: 맞힌 쪽이 잠식 탄을 쏘면 겹을 쌓는다 */
export function corrodeOnHit(s: BattleState, u: UnitState, attackerUid: number): void {
  if (u.hp <= 0) return;
  const a = s.units.find((x) => x.uid === attackerUid);
  const n = a?.stats.corrode;
  if (!n || a.side === u.side) return;
  addCorrode(s, u, n * (stormOn(s) ? s.corrodeStorm!.mul : 1));
}

/** 받는 피해 배율 (가득 찼으면 1.15) */
export const corrodeMul = (s: BattleState, u: UnitState): number => (u.corrode && corrodeFull(s, u) ? 1 + CORRODE_VULN : 1);

const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');

/**
 * 잠식된 적(fromSide 의 적)을 모두 터뜨린다: 겹 × perStack 피해, 겹 × spreadRatio 가 곁(spreadRadius)의 다른 적에게 번진다.
 * 먼저 모두 터뜨린 뒤 번지므로, 번진 겹은 이번에 터지지 않는다. 돌려주는 값 = 터진 적 수
 */
export function detonateAll(
  s: BattleState, ctx: BattleCtx, fromSide: Side, perStack: number, spreadRadius: number, spreadRatio: number,
): number {
  const hit: Array<{ u: UnitState; n: number }> = [];
  for (const u of s.units) {
    if (u.side === fromSide || u.hp <= 0) continue;
    const n = corrodeStacks(s, u);
    if (n >= 1) hit.push({ u, n });
  }
  if (!hit.length) return 0;
  // 먼저 겹을 지운다 (터지는 피해에 +15% 가 다시 붙지 않게)
  for (const h of hit) h.u.corrode = undefined;
  for (const h of hit) {
    const dmg = Math.floor(h.n) * perStack * (isBoss(h.u) ? CORRODE_BOSS_MUL : 1);
    damageUnit(s, ctx, h.u, dmg, null, 6);
    emit(s, 'spark', h.u.pos, AMBER, { count: 4 + Math.floor(h.n / 2), speed: 120, life: 0.45, size: 2.6, drag: 2 });
    emit(s, 'ring', h.u.pos, AMBER_LIGHT, { life: 0.4, size: h.u.radius * 3 + h.n * 3 });
  }
  // 번짐: 터진 자리 곁의 다른 적에게 겹의 절반
  const r2 = spreadRadius * spreadRadius;
  for (const h of hit) {
    const give = Math.floor(h.n * spreadRatio);
    if (give <= 0) continue;
    for (const e of s.units) {
      if (e === h.u || e.side === fromSide || e.hp <= 0) continue;
      if (dist2(e.pos, h.u.pos) > r2 + e.radius * e.radius) continue;
      addCorrode(s, e, give);
    }
  }
  emit(s, 'flash', hit[0].u.pos, AMBER_LIGHT, { life: 0.2, size: 60 });
  addShake(s, Math.min(0.35, 0.08 + hit.length * 0.015));
  sound(s, hit.length >= 6 ? 'boomBig' : 'boomSmall');
  return hit.length;
}

/** 결정화 연쇄를 누른다 (조준 없음). 잠식된 적이 없으면 충전을 아낀다 */
export function releaseChain(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): { ok: true; n: number } | { ok: false; reason: 'charge' | 'noTarget' | 'none' } {
  const m = chainMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!corrodedFoes(s).length) return { ok: false, reason: 'noTarget' };
  const n = detonateAll(s, ctx, 'player', m.perStack, m.spreadRadius, m.spreadRatio);
  st.charge = 0;
  st.chainFullAt = undefined;
  st.chainBursts = (st.chainBursts ?? 0) + n;
  if (who === 'player') { st.uses = (st.uses ?? 0) + 1; sound(s, 'ready'); }
  return { ok: true, n };
}

/** 잠식된 적 (겹이 1 이상) */
export function corrodedFoes(s: BattleState, min = 1): UnitState[] {
  return s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && corrodeStacks(s, u) >= min);
}

/** 잠식 겹의 합 */
export const totalCorrode = (s: BattleState): number => corrodedFoes(s).reduce((a, u) => a + corrodeStacks(s, u), 0);

/** 매 틱 (장치 갱신): 잠식 탄이 전장에 있음을 알리고, 충전이 찬 때를 적어 둔다 */
export function updateChain(s: BattleState, who: MechanicOwner): void {
  s.corrodeOn = true;
  const st = mstate(s, who);
  if (st.charge >= 1 && st.chainFullAt === undefined) st.chainFullAt = s.time;
  if (s.corrodeStorm && s.time >= s.corrodeStorm.until + 1) s.corrodeStorm = undefined;
}

/** 포자 폭풍 동안 잠식된 적이 쓰러지면 그 겹을 곁의 적에게 모두 옮긴다 (combat.onUnitKilled 가 부른다) */
export function corrodePassOn(s: BattleState, u: UnitState): void {
  if (!stormOn(s) || u.side !== 'enemy') return;
  const n = corrodeStacks(s, u);
  u.corrode = undefined;
  if (n < 1) return;
  const R = s.corrodeStorm!.pass;
  let any = false;
  for (const e of s.units) {
    if (e === u || e.side !== u.side || e.hp <= 0) continue;
    if (dist2(e.pos, u.pos) > R * R + e.radius * e.radius) continue;
    addCorrode(s, e, n);
    any = true;
  }
  if (any) emit(s, 'smoke', u.pos, '#8a6a3a', { count: 4, speed: 60, life: 0.8, size: 8, drag: 1 });
}

/** 궁극기 시작: 폭풍을 건다 */
export function startStorm(s: BattleState, duration: number, mul: number, pass: number): void {
  s.corrodeOn = true;
  s.corrodeStorm = { until: s.time + duration, mul, pass };
}
