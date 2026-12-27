/**
 * 5.169 새로 나온 병력이 설 자리: 집결지(없으면 기지 앞) 둘레의 빈자리를 가까운 곳부터 준다.
 * 전열은 바깥쪽, 후열은 기지 쪽을 먼저 고른다. 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import type { BattleCtx } from './combat';
import { roleOf } from './difficulty';
import { blockedAt, navOf } from './nav';
import { bodyRadius } from './simulation';
import type { BattleState, UnitState, Vec2 } from './types';

const CELL = 26;
/** 이보다 멀리까지는 늘어서지 않는다 */
export const MUSTER_REACH = 340;

export function musterSpot(s: BattleState, ctx: BattleCtx, u: UnitState, center: Vec2): Vec2 | null {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const nav = navOf(ctx.mission), { width, height } = ctx.mission.map;
  const me = bodyRadius(u.radius);
  // 이미 서 있거나 그리로 가는 병력이 차지한 자리
  const taken = s.units.filter((o) => o !== u && o.side === 'player' && o.hp > 0).map((o) => {
    const at = o.order.type === 'move' || o.order.type === 'attackMove' ? o.order.pos : o.pos;
    return { x: at.x, y: at.y, r: bodyRadius(o.radius) };
  }).filter((o) => Math.hypot(o.x - center.x, o.y - center.y) < MUSTER_REACH + 80);
  let fx = base ? center.x - base.pos.x : 1, fy = base ? center.y - base.pos.y : 0;
  const len = Math.hypot(fx, fy) || 1; fx /= len; fy /= len;
  const lean = roleOf(unitById.get(u.defId)) === 'front' ? -0.4 : 0.4;
  let best: Vec2 | null = null, bestKey = Infinity;
  const n = Math.ceil(MUSTER_REACH / CELL);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const dx = i * CELL, dy = j * CELL, d = Math.hypot(dx, dy);
    if (d > MUSTER_REACH) continue;
    const key = d + lean * (dx * fx + dy * fy);
    if (key >= bestKey) continue;
    const p = { x: center.x + dx, y: center.y + dy };
    if (p.x < me || p.y < me || p.x > width - me || p.y > height - me) continue;
    if (base && Math.hypot(p.x - base.pos.x, p.y - base.pos.y) < base.radius + me + 14) continue;
    if (nav && blockedAt(nav, p)) continue;
    if (taken.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < (o.r + me) * 1.2 + 10)) continue;
    best = p; bestKey = key;
  }
  return best;
}
