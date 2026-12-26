/**
 * 5.126 「막기」 목표에서 병력이 서 있을 자리 (AI 아군과 시험용 봇이 함께 쓴다).
 * - 길을 따라 지나가는 적: 길목(그 길에서 내 기지와 가장 가까운 점)을 막는다. 길목을 지나친 적이 있으면 그 적을 쫓는다.
 * - 제자리에 서 있는 표적(뿌리 마디): 가장 가까운 것부터 찾아간다.
 * - 기지로 오는 적: null (하던 대로 기지 앞에서 맞는다)
 */
import type { BattleCtx } from './combat';
import type { BattleState, UnitState, Vec2 } from './types';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export interface InterceptSpot { pos: Vec2; kind: 'choke' | 'runner' | 'still' }

/** 길에서 막을 자리: 양 끝을 뺀 점 가운데 내 기지와 가장 가까운 것 */
export function chokeOf(ctx: BattleCtx, points: string[]): { pos: Vec2; index: number } | null {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  let best: { pos: Vec2; index: number } | null = null;
  for (let i = 1; i < points.length - 1; i++) {
    const p = ctx.pointDefs.get(points[i]);
    if (p && (!best || (base && d2(p.pos, base.pos) < d2(best.pos, base.pos)))) best = { pos: p.pos, index: i };
  }
  return best;
}

export function interceptSpot(s: BattleState, ctx: BattleCtx, from: Vec2): InterceptSpot | null {
  const ob = ctx.mission.objectives[s.objectiveIndex];
  if (ob?.type !== 'intercept') return null;
  const live = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !!u.waveId && ob.waveIds.includes(u.waveId));
  // 길목을 지나친 적: 가장 멀리 간 것
  let runner: UnitState | null = null, far = -1, choke: Vec2 | null = null;
  for (const u of live) {
    if (u.order.type !== 'followPath') continue;
    const o = u.order, path = ctx.mission.map.paths.find((p) => p.id === o.pathId);
    const c = path && chokeOf(ctx, path.points);
    if (!path || !c) continue;
    choke ??= c.pos;
    if (o.index > c.index && o.index > far) { runner = u; far = o.index; }
  }
  if (runner) return { pos: runner.pos, kind: 'runner' };
  if (choke) return { pos: choke, kind: 'choke' };
  // 제자리 표적
  const still = live.filter((u) => u.stats.moveSpeed <= 0).sort((a, b) => d2(a.pos, from) - d2(b.pos, from))[0];
  if (still) return { pos: still.pos, kind: 'still' };
  // 다음 무리가 오기 전: 그 길목에서 기다린다
  const next = ctx.mission.waves.find((w) => ob.waveIds.includes(w.id) && !!w.pathId && s.waveClearedAt[w.id] === undefined);
  const path = next && ctx.mission.map.paths.find((p) => p.id === next.pathId);
  const c = path && chokeOf(ctx, path.points);
  return c ? { pos: c.pos, kind: 'choke' } : null;
}
