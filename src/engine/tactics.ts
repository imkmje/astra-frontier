/**
 * 적 지휘 (4.16): 웨이브가 나올 때 고르는 수법.
 * - weakest: 내 병력이 가장 적은 내 지점(기지·점령한 거점)을 노린다
 * - flank:   곧장 오지 않고 옆으로 크게 돌아서 들어온다 (내 병력이 적은 쪽으로)
 * - muster:  출현 지점에 다 모일 때까지 기다렸다가 한꺼번에 출발한다
 * 작전 데이터에 tactic 을 적은 웨이브, 또는 '어려움' 난이도에서 일부 웨이브만 쓴다.
 * 경로를 따라가는 웨이브(열차)와 끝없는 전선은 건드리지 않는다.
 */
import type { BattleState, Id, Vec2, WaveDef, WaveTactic } from './types';
import type { BattleCtx } from './combat';
import { atLeast } from './difficulty';
import { blockedAt, findPath, navOf } from './nav';

/** 모이는 웨이브가 마지막 유닛이 나온 뒤 더 기다리는 시간 */
export const MUSTER_WAIT = 8;
/** 우회하다 이만큼(마지막 유닛이 나온 뒤 초) 지나도 못 닿으면 곧장 간다 */
export const FLANK_GIVE_UP = 60;
/** 지점을 지키는 병력으로 세는 거리 */
const GUARD_R = 420;

/** '어려움'에서 자동으로 붙는 수법: 웨이브 순서대로 없음 → 우회 → 집결 → 약한 쪽 */
const HARD_CYCLE: Array<WaveTactic | undefined> = [undefined, 'flank', 'muster', 'weakest'];
/** (4.27) '매우 어려움': 쉬는 웨이브 없이 셋을 돌려 쓴다 */
const VERY_HARD_CYCLE: WaveTactic[] = ['flank', 'muster', 'weakest'];

export function tacticOf(s: BattleState, ctx: BattleCtx, w: WaveDef): WaveTactic | undefined {
  if (w.pathId || ctx.mission.endless) return undefined;
  if (w.tactic) return w.tactic;
  if (!atLeast(s.difficulty, 'hard')) return undefined;
  const i = ctx.mission.waves.findIndex((x) => x.id === w.id);
  if (i < 0) return undefined;
  const auto = atLeast(s.difficulty, 'veryHard') ? VERY_HARD_CYCLE[i % VERY_HARD_CYCLE.length] : HARD_CYCLE[i % HARD_CYCLE.length];
  // (5.197.7) 수송대·착륙장처럼 작전이 콕 집은 자리로 가는 무리는 난이도 때문에 엉뚱한 곳으로 방향을 틀지 않는다
  if (auto === 'weakest' && w.targetPointId && ctx.pointDefs.get(w.targetPointId)?.kind === 'waypoint') return undefined;
  return auto;
}

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const guards = (s: BattleState, p: Vec2) =>
  s.units.filter((u) => u.side === 'player' && u.hp > 0 && d2(u.pos, p) < GUARD_R * GUARD_R).length;

/** 웨이브 하나의 계획 (나올 때 한 번 정한다) */
export function planWave(s: BattleState, ctx: BattleCtx, w: WaveDef, lastSpawnAt: number): NonNullable<BattleState['wavePlans']>[Id] | null {
  const tactic = tacticOf(s, ctx, w);
  if (!tactic) return null;
  const spawn = ctx.pointDefs.get(w.spawnPointId);
  let pointId = w.targetPointId ?? 'playerBase';
  const target = ctx.pointDefs.get(pointId);
  if (!spawn || !target) return null;
  if (tactic === 'weakest') {
    // 내 것인 지점 가운데 지키는 병력이 가장 적은 곳 (같으면 원래 목표)
    const mine = ctx.mission.map.points.filter((p) => s.points[p.id]?.owner === 'player' && p.kind !== 'spawn');
    let best = target, bestN = guards(s, target.pos);
    for (const p of mine) {
      const n = guards(s, p.pos);
      if (n < bestN) { best = p; bestN = n; }
    }
    pointId = best.id;
    return { tactic, pointId };
  }
  if (tactic === 'flank') {
    // 출현→목표 선의 옆쪽으로 벗어난 곳을 거쳐 간다. 두 쪽 중 내 병력이 적은 쪽.
    // 바위 속이거나 길이 없는 곳이면 덜 벗어난 곳을 시도하고, 끝내 없으면 곧장 온다
    const dx = target.pos.x - spawn.pos.x, dy = target.pos.y - spawn.pos.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const mid = { x: spawn.pos.x + dx * 0.55, y: spawn.pos.y + dy * 0.55 };
    const W = ctx.mission.map.width, H = ctx.mission.map.height;
    const clamp = (p: Vec2) => ({ x: Math.max(80, Math.min(W - 80, p.x)), y: Math.max(80, Math.min(H - 80, p.y)) });
    const nav = navOf(ctx.mission);
    const ok = (p: Vec2) => !nav || (!blockedAt(nav, p) && !!findPath(nav, spawn.pos, p) && !!findPath(nav, p, target.pos));
    for (const k of [0.4, 0.3, 0.2]) {
      const a = clamp({ x: mid.x + nx * len * k, y: mid.y + ny * len * k });
      const b = clamp({ x: mid.x - nx * len * k, y: mid.y - ny * len * k });
      const cands = (guards(s, a) <= guards(s, b) ? [a, b] : [b, a]).filter(ok);
      if (cands.length) return { tactic, pointId, via: cands[0], viaUntil: s.time + lastSpawnAt + FLANK_GIVE_UP };
    }
    return null;
  }
  return { tactic, pointId, holdUntil: s.time + lastSpawnAt + MUSTER_WAIT };
}

/** 무전 한 줄: 수법을 플레이어가 알아채게 */
export function tacticRadio(t: WaveTactic, pointLabel: string): string {
  if (t === 'weakest') return `적이 수비가 얇은 ${pointLabel} 쪽으로 방향을 틉니다.`;
  if (t === 'flank') return '적 무리가 정면을 피해 옆으로 돌아옵니다.';
  return '적이 출현 지점에 모이고 있습니다. 한꺼번에 몰려올 겁니다.';
}
