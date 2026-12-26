/**
 * 5.128 「보급품 챙기기」 목표에서 병력이 할 일 (AI 아군과 시험용 봇이 함께 쓴다).
 * - 줍는 부대: 부대의 3분의 1까지(적어도 한 기). 먼저 사라질 상자부터, 닿을 수 있는 가장 가까운 병력이 간다.
 *   이미 내 병력 곁에 있어 저절로 끌려올 상자에는 따로 보내지 않는다.
 * - 치는 부대: 나머지는 가장 가까운 화물 열차로. 열차가 없으면 선로에서 내 기지와 가장 가까운 자리에서 기다린다.
 */
import type { BattleCtx } from './combat';
import { chokeOf } from './interceptAI';
import { CRATE_PULL } from './sideOps';
import type { BattleState, UnitState, Vec2 } from './types';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export interface HaulPlan { pickers: Array<{ unit: UnitState; pos: Vec2 }>; spot: Vec2 | null }

/** 선로를 도는 화물 열차인가 (기지를 노리는 적과 구분) */
export const isLootTrain = (ctx: BattleCtx, u: UnitState): boolean => u.order.type === 'followPath' && !!ctx.mission.loot?.[u.defId];

export function haulPlan(s: BattleState, ctx: BattleCtx, mine: UnitState[]): HaulPlan | null {
  if (ctx.mission.objectives[s.objectiveIndex]?.type !== 'haul' || !mine.length) return null;
  const pickers: HaulPlan['pickers'] = [], busy = new Set<number>();
  const max = Math.max(1, Math.floor(mine.length / 3));
  const free = mine.filter((u) => u.stats.moveSpeed > 0 && u.siegeState === 'mobile');
  for (const c of [...(s.crates ?? [])].sort((a, b) => a.until - b.until)) {
    if (pickers.length >= max) break;
    if (s.units.some((u) => u.side === 'player' && u.hp > 0 && d2(u.pos, c.pos) < CRATE_PULL ** 2)) continue;
    let best: UnitState | null = null;
    for (const u of free) {
      if (busy.has(u.uid) || Math.sqrt(d2(u.pos, c.pos)) - CRATE_PULL > u.stats.moveSpeed * (c.until - s.time)) continue;
      if (!best || d2(u.pos, c.pos) < d2(best.pos, c.pos)) best = u;
    }
    if (!best) continue;
    busy.add(best.uid);
    pickers.push({ unit: best, pos: { ...c.pos } });
  }
  const c = { x: mine.reduce((t, u) => t + u.pos.x, 0) / mine.length, y: mine.reduce((t, u) => t + u.pos.y, 0) / mine.length };
  let train: UnitState | null = null;
  for (const u of s.units) if (u.side === 'enemy' && u.hp > 0 && isLootTrain(ctx, u) && (!train || d2(u.pos, c) < d2(train.pos, c))) train = u;
  // 5.133 별 줍는 밤: 조각을 싣고 달아나는 차량 → 가장 가까운 조각 → 전장 한가운데
  if (ctx.mission.starfall) {
    const by = <T extends { pos: Vec2 }>(l: T[]) => l.sort((a, b) => d2(a.pos, c) - d2(b.pos, c))[0]?.pos;
    const at = by(s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !!u.carry)) ?? by([...(s.crates ?? [])]);
    return { pickers, spot: at ? { ...at } : { x: ctx.mission.map.width / 2, y: ctx.mission.map.height / 2 } };
  }
  const path = ctx.mission.map.paths[0];
  return { pickers, spot: train ? { ...train.pos } : (path && chokeOf(ctx, path.points)?.pos) ?? null };
}
