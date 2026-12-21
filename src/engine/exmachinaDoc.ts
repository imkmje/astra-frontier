/**
 * 엑스마키나 교리 (플레이어 주력만, AI 아군 엑스마키나는 기본 패시브 「집행의 서약」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 강림 착지(exmachina.landDescent)에서 갈라 넣는다.
 * - 구원 강림 (exm_docChoir): 강림이 아군을 위해 내려앉는다. 둘레의 아군은 최대 체력 SAVE_HEAL 을 되찾고
 *   SAVE_GUARD_SEC 초 동안 받는 피해 -SAVE_GUARD. 최근(SAVE_WINDOW 초)에 쓰러진 내 병력 SAVE_RAISE 기가 착지 곁에 체력 SAVE_RAISE_HP 로 되살아난다.
 *   그 대신 적에게는 피해 SAVE_HIT 배, 멈춤 없음.
 * - 끝없는 집행 (exm_docJudge): 엑스마키나가 쓰러뜨린 적마다 강림 충전 CHAIN_GAIN (정예 CHAIN_ELITE, 보스 CHAIN_BOSS).
 *   그 대신 강림이 아군을 고치지 않는다. (엑스마키나 받는 피해 +는 데이터 수정자)
 * - 수행 드론 (exm_docSanctum): 강림할 때 엑스마키나 곁(ESCORT_R)의 계시 드론이 함께 내려앉아 착지 둘레에 둘러서고,
 *   저마다 둘레(ESCORT_HIT_R) 피해 ESCORT_HIT. (드론 체력 +, 강림 충전이 느려지는 것은 데이터 수정자)
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea, dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit } from './fx';
import { heroUnit } from './hero';
import { mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export type ExmDoc = 'save' | 'chain' | 'escort';
const EXM_DOC_OF: Record<string, ExmDoc> = { exm_docChoir: 'save', exm_docJudge: 'chain', exm_docSanctum: 'escort' };

/** 지금 끼운 엑스마키나 교리 (주력이 엑스마키나가 아니거나 기본 패시브면 null) */
export function exmDoctrine(s: BattleState): ExmDoc | null {
  return s.loadout.mainCommanderId === 'exmachina' ? EXM_DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const exmDocOf = (s: BattleState, who: MechanicOwner): ExmDoc | null => (who === 'player' ? exmDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

const EXM_GOLD = '#ffd77a';
const EXM_WHITE = '#fff6dc';

/* ── 구원 강림 ── */
export const SAVE_HEAL = 0.4;
export const SAVE_GUARD = 0.3;
export const SAVE_GUARD_SEC = 4;
export const SAVE_HIT = 0.5;
/** 착지 곁에 되살리는 최근(SAVE_WINDOW 초 안)에 쓰러진 내 병력 수 · 되살아난 체력 */
export const SAVE_RAISE = 2;
export const SAVE_WINDOW = 20;
export const SAVE_RAISE_HP = 0.5;
const SAVE_KEY = 'exmSave';

/** 착지: 둘레의 아군을 살린다 (회복 · 잠깐 덜 맞기), 그리고 방금 쓰러진 병력을 곁에 되살린다 */
export function saveLanding(s: BattleState, to: Vec2, radius: number, hero: UnitState): void {
  const side = hero.side;
  for (const u of s.units) {
    if (u.side !== side || u.hp <= 0 || dist2(u.pos, to) > (radius + u.radius) ** 2) continue;
    if (unitById.get(u.defId)?.tags.includes('structure')) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * SAVE_HEAL);
    keyedBuff(s, u, SAVE_KEY, SAVE_GUARD_SEC, [{ stat: 'damageTaken', op: 'mul', value: -SAVE_GUARD }]);
    emit(s, 'ember', u.pos, EXM_GOLD, { count: 3, speed: 40, life: 0.8, size: 2.6, dir: -Math.PI / 2, spread: 0.7 });
  }
  // 방금 쓰러진 내 병력 (망자의 행진과 같은 기록, 가장 최근부터)
  const graves = (s.graves ?? []).filter((g) => g.who === 'player' && g.at >= s.time - SAVE_WINDOW).slice(-SAVE_RAISE).reverse();
  let raised = 0;
  for (const g of graves) {
    const a = raised * Math.PI + 1.1;
    const p = { x: to.x + Math.cos(a) * 55, y: to.y + Math.sin(a) * 55 };
    const u = spawnUnit(s, g.defId, side, 'player', p, { type: 'attackMove', pos: { ...to } });
    s.graves = (s.graves ?? []).filter((x) => x !== g);
    if (!u) continue;
    u.hp = u.stats.maxHp * SAVE_RAISE_HP;
    raised++;
    emit(s, 'flash', p, EXM_WHITE, { life: 0.3, size: u.radius * 4 });
    emit(s, 'ring', p, EXM_WHITE, { life: 0.8, size: u.radius * 5 });
    emit(s, 'ember', p, EXM_GOLD, { count: 6, speed: 50, life: 1, size: 2.6, dir: -Math.PI / 2, spread: 0.5 });
  }
  // 내려앉은 자리에 흰 빛 고리가 오래 남는다 (돌보는 빛)
  emit(s, 'ring', to, EXM_WHITE, { life: SAVE_GUARD_SEC * 0.5, size: radius * 2 });
  tally(s, 'raised', raised);
}

/** 봇: 구원 강림을 내릴 자리 — 다친 아군(60% 아래)이 많이 모이고 적과 맞붙은 곳 (되살릴 병력이 있으면 덜 모여도) */
export function savePlan(s: BattleState, hero: UnitState, reach: number, radius: number): Vec2 | null {
  let best: Vec2 | null = null, score = 0;
  for (const t of s.units) {
    if (t.side !== hero.side || t.hp <= 0 || dist2(t.pos, hero.pos) > reach * reach) continue;
    if (!s.units.some((e) => e.side !== hero.side && e.hp > 0 && dist2(e.pos, t.pos) < 300 * 300)) continue;
    let k = 0;
    for (const u of s.units) {
      if (u.side !== hero.side || u.hp <= 0 || dist2(u.pos, t.pos) > radius * radius) continue;
      if (u.hp < u.stats.maxHp * 0.6) k += 1;
    }
    if (k > score) { score = k; best = t.pos; }
  }
  const graves = (s.graves ?? []).filter((g) => g.who === 'player' && g.at >= s.time - SAVE_WINDOW).length;
  return score + Math.min(SAVE_RAISE, graves) * 2 >= 4 ? best : null;
}

/* ── 끝없는 집행 ── */
export const CHAIN_GAIN = 0.08;
export const CHAIN_ELITE = 0.2;
export const CHAIN_BOSS = 0.4;

/** combat.onUnitKilled (적): 엑스마키나가 쓰러뜨렸으면 강림 충전 */
export function exmOnKill(s: BattleState, dead: UnitState): void {
  if (exmDoctrine(s) !== 'chain') return;
  const h = heroUnit(s, 'player');
  if (!h || dead.lastAttacker !== h.uid) return;
  const st = mstate(s, 'player');
  if (st.charge >= 1) return;
  const boss = unitById.get(dead.defId)?.tags.includes('boss');
  st.charge = Math.min(1, st.charge + (boss ? CHAIN_BOSS : dead.elite ? CHAIN_ELITE : CHAIN_GAIN));
  emit(s, 'spark', h.pos, EXM_GOLD, { count: 4, speed: 70, life: 0.35, size: 2.2, dir: -Math.PI / 2, spread: 0.5 });
  tally(s, 'chain');
}

/* ── 수행 드론 ── */
export const ESCORT_ID = 'exm_drone';
export const ESCORT_R = 450;
export const ESCORT_HIT = 60;
export const ESCORT_HIT_R = 60;

/** 착지: from 곁의 계시 드론이 함께 내려와 to 둘레에 둘러서며 내리친다 */
export function escortLanding(s: BattleState, ctx: BattleCtx, from: Vec2, to: Vec2, who: MechanicOwner): number {
  const drones = s.units.filter((u) => u.defId === ESCORT_ID && u.controller === who && u.hp > 0 && dist2(u.pos, from) <= ESCORT_R * ESCORT_R);
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  drones.forEach((d, i) => {
    const a = (i / drones.length) * Math.PI * 2 + 0.4;
    const r = 80 + (i % 2) * 30;
    let p = { x: Math.max(8, Math.min(width - 8, to.x + Math.cos(a) * r)), y: Math.max(8, Math.min(height - 8, to.y + Math.sin(a) * r)) };
    if (nav && blockedAt(nav, p)) p = { ...to };
    emit(s, 'spark', d.pos, EXM_GOLD, { count: 4, speed: 60, life: 0.3, size: 2, dir: -Math.PI / 2, spread: 0.4 });
    d.pos = p; d.path = undefined; d.vel.x = 0; d.vel.y = 0; d.chaseUid = null;
    d.order = { type: 'attackMove', pos: { ...to } };
    damageArea(s, ctx, d.side, p, ESCORT_HIT_R, ESCORT_HIT, 1, d.uid);
    emit(s, 'flash', p, EXM_WHITE, { life: 0.18, size: 40 });
    emit(s, 'ring', p, EXM_GOLD, { life: 0.4, size: ESCORT_HIT_R * 2 });
  });
  tally(s, 'escort', drones.length);
  return drones.length;
}
