/**
 * 5.167 에테르가 바닥나 상위 병력을 못 만드는데 자재만 쌓일 때, 차지할 만한 에테르 거점을 찾아 준다.
 * 상태에서 바로 확인되는 것만 보고, 상태는 바꾸지 않는다.
 */
import type { BattleCtx } from './combat';
import { unitCostOf } from './simulation';
import type { BattleState, MapPointDef } from './types';

/** 이만큼 자재가 남아돌아야 「자재만 쌓인다」고 본다 */
export const IDLE_ALLOY = 400;
/** 처치 보상으로 조금씩 들어오는 에테르는 바닥으로 친다 */
const LOW_ETHER = 15;

/** 에테르가 없어 묶여 있는가: 에테르 드는 병력이 있는데 하나도 살 수 없고, 가진 에테르 거점도 없다 */
export function etherDry(s: BattleState, ctx: BattleCtx): boolean {
  if (s.resources.alloy < IDLE_ALLOY) return false;
  const costs = s.buildable.map((id) => unitCostOf(s, id).ether).filter((e) => e > 0);
  if (!costs.length || s.resources.ether >= Math.max(LOW_ETHER, Math.min(...costs))) return false;
  return !ctx.mission.map.points.some((p) => p.kind === 'etherNode' && s.points[p.id]?.owner === 'player');
}

/** 기지에서 가장 가까운 에테르 거점. 묶여 있지 않거나, 거점이 없거나, 이미 차지하는 중이면 null */
export function etherAdvice(s: BattleState, ctx: BattleCtx): MapPointDef | null {
  if (s.outcome !== 'running' || !etherDry(s, ctx)) return null;
  const pts = ctx.mission.map.points, nodes = pts.filter((p) => p.kind === 'etherNode');
  const base = pts.find((p) => p.kind === 'playerBase');
  if (!nodes.length || !base || nodes.some((p) => (s.points[p.id]?.captureProgress ?? 0) > 0)) return null;
  const d = (p: MapPointDef) => Math.hypot(p.pos.x - base.pos.x, p.pos.y - base.pos.y);
  return nodes.reduce((a, b) => (d(b) < d(a) ? b : a));
}
