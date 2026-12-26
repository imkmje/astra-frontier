/**
 * 5.147 외전 「수레 밀기」의 규칙 (MissionDef.push, 목표 'push').
 * - 솥을 실은 수레가 두 끝(from = 우리 쪽, to = 상대 쪽) 사이 한가운데에 놓인다.
 * - 수레 둘레(radius) 안에 있는 병력이 힘이다. 한 기가 1, 영웅은 HERO_WEIGHT, 한쪽에서 PUSH_CAP 까지만 센다.
 * - 힘이 센 쪽으로 구른다. 빠르기는 힘의 차이에 비례하고, 차이가 PUSH_CAP 이면 초당 speed.
 * - PUSH_LATE 초가 지나면 막판: 두 배로 빨리 구른다.
 * - 상대 쪽 끝에 닿으면 이기고, 우리 쪽 끝에 닿으면 진다.
 * - 상대 부대는 기지로 오지 않고 수레만 노린다. 수레 곁에서 쉬다가 뒤처진 병력은 어느 쪽이든 수레를 따라붙는다.
 */
import type { BattleCtx } from './combat';
import { unitById } from '../data/roster';
import { sound } from './fx';
import { isHeroUnit } from './hero';
import { radio, radioOnce } from './radio';
import type { BattleState, UnitState, Vec2 } from './types';

export const PUSH_CAP = 10;
export const HERO_WEIGHT = 4;
export const PUSH_LATE = 360;
export const PUSH_LATE_MUL = 2;
/** 5.148 수레 몸통: 걷는 병력은 수레 한가운데에서 이만큼 안으로 들어오지 못한다 */
export const CART_BODY = 50;
const THINK = 1;
/** 우리 병력이 서는 자리: 수레에서 우리 쪽으로 이만큼 */
const STAND = 110;

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** 수레가 다니는 길의 두 끝 */
export function pushEnds(ctx: BattleCtx): { a: Vec2; b: Vec2; len: number } | null {
  const def = ctx.mission.push, a = def && ctx.pointDefs.get(def.from)?.pos, b = def && ctx.pointDefs.get(def.to)?.pos;
  return a && b ? { a, b, len: Math.hypot(b.x - a.x, b.y - a.y) || 1 } : null;
}
/** 수레가 지금 있는 자리 */
export function cartPos(s: BattleState, ctx: BattleCtx): Vec2 | null {
  const e = pushEnds(ctx), t = s.push?.t ?? 0.5;
  return e ? { x: e.a.x + (e.b.x - e.a.x) * t, y: e.a.y + (e.b.y - e.a.y) * t } : null;
}
const weight = (u: UnitState) => (isHeroUnit(u) ? HERO_WEIGHT : 1);
const pusher = (s: BattleState, u: UnitState) => u.hp > 0 && u.stats.moveSpeed > 0 && u.uid !== s.convoy?.uid;

/** 수레 둘레에 선 양쪽의 힘 (PUSH_CAP 까지) */
export function pushForce(s: BattleState, ctx: BattleCtx): { mine: number; theirs: number } {
  const at = cartPos(s, ctx), r2 = (ctx.mission.push?.radius ?? 0) ** 2;
  let mine = 0, theirs = 0;
  if (at) for (const u of s.units) {
    if (!pusher(s, u) || d2(u.pos, at) > r2) continue;
    if (u.side === 'player') mine += weight(u); else theirs += weight(u);
  }
  return { mine: Math.min(PUSH_CAP, mine), theirs: Math.min(PUSH_CAP, theirs) };
}

/** 우리 병력이 가서 설 자리 (수레에서 우리 쪽으로 조금) */
export function pushSpot(s: BattleState, ctx: BattleCtx): Vec2 | null {
  const e = pushEnds(ctx), at = cartPos(s, ctx);
  return e && at ? { x: at.x - ((e.b.x - e.a.x) / e.len) * STAND, y: at.y - ((e.b.y - e.a.y) / e.len) * STAND } : null;
}

export function updatePush(s: BattleState, ctx: BattleCtx, dt: number): void {
  const def = ctx.mission.push, e = pushEnds(ctx);
  if (!def || !e || s.outcome !== 'running') return;
  const p = (s.push ??= { t: 0.5, v: 0, mine: 0, theirs: 0, late: false, low: 0.5, thinkAt: 0 });
  if (!p.late && s.time >= PUSH_LATE) {
    p.late = true;
    sound(s, 'warn');
    radio(s, '관제', '막판입니다. 지금부터 수레가 두 배로 빨리 구릅니다.', 'warn');
  }
  const f = pushForce(s, ctx);
  p.mine = f.mine; p.theirs = f.theirs;
  p.v = ((f.mine - f.theirs) / PUSH_CAP) * def.speed * (p.late ? PUSH_LATE_MUL : 1);
  shove(s, ctx);
  const before = p.t;
  p.t = Math.max(0, Math.min(1, p.t + (p.v * dt) / e.len));
  p.low = Math.min(p.low, p.t);
  if (before < 0.75 && p.t >= 0.75) radioOnce(s, 'push_near', '하나', '조금만 더요! 상대 식당 문이 보여요!', 'good');
  if (before > 0.25 && p.t <= 0.25) radioOnce(s, 'push_far', '룩', '수레가 우리 식당 앞까지 왔습니다. 병력을 수레 곁으로 모으십시오.', 'warn');
  if (p.t <= 0) {
    s.outcome = 'defeat';
    s.endReason = '수레가 우리 쪽 끝까지 밀려왔습니다';
    return;
  }
  if (s.time >= p.thinkAt) { p.thinkAt = s.time + THINK; think(s, ctx, e); }
}

/** 수레 몸통에 겹친 병력을 옆으로 밀어낸다 (나는 병력은 그대로 지나간다) */
function shove(s: BattleState, ctx: BattleCtx): void {
  const at = cartPos(s, ctx)!;
  for (const u of s.units) {
    if (u.hp <= 0 || u.stats.moveSpeed <= 0 || unitById.get(u.defId)?.tags.includes('air')) continue;
    const dx = u.pos.x - at.x, dy = u.pos.y - at.y, d = Math.hypot(dx, dy);
    if (d >= CART_BODY) continue;
    // 한가운데에 꼭 겹쳤으면 병력마다 정해진 쪽으로 뺀다
    const a = d > 0.5 ? Math.atan2(dy, dx) : (u.uid * 2.4) % (Math.PI * 2);
    u.pos.x = at.x + Math.cos(a) * CART_BODY; u.pos.y = at.y + Math.sin(a) * CART_BODY;
  }
}

/** 쉬는 병력이 수레에서 이만큼(반지름의 비율) 멀어지면, 안쪽 자리(IN)로 따라붙는다 */
const OUT = 0.7, IN = 0.45;

/** 상대는 수레로 모이고, 수레 곁에서 쉬다가 뒤처진 병력은 수레를 따라붙는다 */
function think(s: BattleState, ctx: BattleCtx, e: { a: Vec2; b: Vec2; len: number }): void {
  const at = cartPos(s, ctx)!, r = ctx.mission.push!.radius;
  const ux = (e.b.x - e.a.x) / e.len, uy = (e.b.y - e.a.y) / e.len;
  for (const u of s.units) {
    if (!pusher(s, u) || u.order.type === 'followPath') continue;
    const d = Math.sqrt(d2(u.pos, at)), near = d <= r + 40, resting = u.order.type === 'idle' && u.targetUid === null && u.targetPointId === null;
    if (u.side === 'enemy' && u.controller === 'enemyAI') {
      // 수레에서 상대 쪽으로 조금 떨어진 자리. 병력마다 옆으로 조금씩 벌려 선다
      const k = ((u.uid * 37) % 9) - 4, goal = { x: at.x + ux * STAND - uy * k * 16, y: at.y + uy * STAND + ux * k * 16 };
      const going = u.order.type === 'attackMove' && d2(u.order.pos, goal) < 70 * 70;
      if (!near && !going) { u.order = { type: 'attackMove', pos: goal }; u.path = undefined; }
      else if (near && (u.order.type === 'advance' || (resting && d > r * OUT))) { u.order = { type: 'attackMove', pos: goal }; u.path = undefined; }
    } else if (u.side === 'player' && near && resting && d > r * OUT && u.siegeState === 'mobile' && !u.dodge) {
      // 서 있던 방향은 그대로 두고 안쪽으로 당겨 선다
      const k = (r * IN) / d;
      u.order = { type: 'attackMove', pos: { x: at.x + (u.pos.x - at.x) * k, y: at.y + (u.pos.y - at.y) * k } }; u.path = undefined;
    }
  }
}
