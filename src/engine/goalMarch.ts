/**
 * 5.134 목표로 보내기: 지금 목표가 있는 자리를 찾고, 쉬는 병력만 그리로 보낸다.
 * 갈 곳은 AI 아군과 같은 계산(interceptAI·haulAI·goals)을 쓴다. 싸우는 중이거나 따로 명령을 받은 병력은 두고 간다.
 */
import type { BattleCtx } from './combat';
import { bossRushInfo, chaseInfo } from './goals';
import { haulPlan } from './haulAI';
import { flagKeepers, holdKeepers, raceSpot } from './race';
import { pushSpot } from './push';
import { torchNow } from './torch';
import { interceptSpot } from './interceptAI';
import { darkMirrors, looseHolds } from './fieldWorks';
import { commandAttack, commandMove } from './simulation';
import type { BattleState, UnitState, Vec2 } from './types';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
/** 이 거리 안에 있으면 이미 도착한 것으로 본다 */
export const GOAL_NEAR = 260;

export interface GoalSpot {
  pos: Vec2;
  /** 병력을 보낼 만한 곳인가 (지켜야 할 기지처럼 보기만 할 곳은 false) */
  send: boolean;
  /** 쫓아가 쳐야 하는 표적 */
  targetUid?: number;
}

export function goalSpot(s: BattleState, ctx: BattleCtx, from: Vec2): GoalSpot | null {
  const ob = ctx.mission.objectives[s.objectiveIndex];
  if (!ob) return null;
  const near = <T extends { pos: Vec2 }>(l: T[]) => [...l].sort((a, b) => d2(a.pos, from) - d2(b.pos, from))[0];
  const go = (pos: Vec2 | undefined, send = true): GoalSpot | null => (pos ? { pos: { ...pos }, send } : null);
  // 빼앗긴 자리·꺼진 거울탑이 먼저다
  if (s.fw?.hold !== undefined && (s.fw.held ?? 0) < (s.fw.need ?? 0)) {
    const at = near(looseHolds(s, ctx.mission));
    if (at) return go(at.pos);
  }
  if (ob.type === 'giveBack') { const at = near(darkMirrors(s, ctx.mission)); if (at) return go(at.pos); }
  switch (ob.type) {
    case 'escape': return go(ob.zone.pos);
    case 'chase': {
      const c = chaseInfo(s, ctx, ob);
      if (c.unit) return { pos: { ...c.unit.pos }, send: true, targetUid: c.unit.uid };
      return c.exit ? go(c.exit, c.spawnIn > 0) : null;
    }
    case 'intercept': return go(interceptSpot(s, ctx, from)?.pos);
    case 'haul': return go(haulPlan(s, ctx, s.units.filter((u) => u.controller === 'player' && u.hp > 0))?.spot ?? undefined);
    case 'race': return go(raceSpot(s, ctx, from)?.pos);
    case 'torch': return go(torchNow(s, ctx)?.pos);
    case 'push': return go(pushSpot(s, ctx) ?? undefined);
    case 'bossRush': return go(bossRushInfo(s, ob).boss?.pos);
    case 'escort': return go(s.units.find((u) => u.uid === s.convoy?.uid && u.hp > 0)?.pos);
    default: {
      const p = 'pointId' in ob && ob.pointId ? ctx.pointDefs.get(ob.pointId) : undefined;
      return go(p?.pos, !!p && p.kind !== 'playerBase');
    }
  }
}

/** 쉬는 병력: 명령도 표적도 없는 내 병력. 자리를 고정한 포대와 움직이지 못하는 것은 뺀다 */
export const restingUnits = (s: BattleState): UnitState[] => s.units.filter((u) =>
  u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0 && u.siegeState === 'mobile' && !u.dodge
  && u.order.type === 'idle' && u.targetUid === null && u.targetPointId === null && u.uid !== s.convoy?.uid);

export interface GoalMarch { spot: GoalSpot; units: UnitState[] }

/** 지금 [목표로 보내기]를 누르면 갈 곳과 갈 병력 */
export function goalMarch(s: BattleState, ctx: BattleCtx): GoalMarch | null {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  // 5.137 깃발 싸움: 내 깃발마다 몇 기는 지키게 두고 간다. 5.180 붙든 자리도 마찬가지
  const all = restingUnits(s), keep = ctx.mission.race ? flagKeepers(s, ctx, all) : ctx.mission.strain ? holdKeepers(s, ctx, all) : null;
  const rest = keep ? all.filter((u) => !keep.has(u.uid)) : all;
  const from = rest.length
    ? { x: rest.reduce((t, u) => t + u.pos.x, 0) / rest.length, y: rest.reduce((t, u) => t + u.pos.y, 0) / rest.length }
    : base?.pos ?? { x: 0, y: 0 };
  const spot = goalSpot(s, ctx, from);
  if (!spot) return null;
  return { spot, units: spot.send ? rest.filter((u) => d2(u.pos, spot.pos) > GOAL_NEAR ** 2) : [] };
}

/** 쉬는 병력을 목표로. 되돌림 값: 떠난 병력 수 */
export function commandGoal(s: BattleState, ctx: BattleCtx): number {
  const m = goalMarch(s, ctx);
  if (!m?.units.length) return 0;
  const ids = new Set(m.units.map((u) => u.uid));
  if (m.spot.targetUid !== undefined) { commandAttack(s, ids, m.spot.targetUid); return ids.size; }
  // 떨어진 것 챙기기: 일부는 상자를 줍고 나머지가 표적으로 간다
  const plan = haulPlan(s, ctx, m.units);
  for (const p of plan?.pickers ?? []) { commandMove(s, [p.unit.uid], p.pos, true); ids.delete(p.unit.uid); }
  if (ids.size) commandMove(s, ids, m.spot.pos, true);
  return m.units.length;
}
