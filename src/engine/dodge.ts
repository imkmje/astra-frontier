/**
 * 5.132 포격 피하기 — 붉은 예고 원(적의 지연 범위 피해) 안에 선 병력을 원 밖으로 뺐다가, 터진 뒤 하던 일로 돌려보낸다.
 * 플레이어 병력은 [피하기]를 눌러야 움직이고, AI 아군은 예고를 본 지 ALLY_REACT 초 뒤 스스로 피한다.
 * 피하는 동안 새 명령을 받으면 그 명령을 따르고, 돌려보내지 않는다.
 * 공성 전개처럼 고정된 병력은 때맞춰 움직일 수 없으므로 그대로 둔다.
 */
import { type BattleCtx } from './combat';
import { blockedAt, navOf } from './nav';
import type { ActiveEffectState, BattleState, UnitOrder, UnitState, Vec2 } from './types';

/** 예고가 이보다 짧으면 보고 피할 수 없다 (낱발 포탄 등) */
export const DODGE_MIN_WARN = 1.5;
export const ALLY_REACT = 0.6;
/** 원의 가장자리에서 이만큼 더 물러난다 */
const CLEAR = 26;

interface Strike { fx: ActiveEffectState; radius: number; left: number }

export function pendingStrikes(s: BattleState): Strike[] {
  const out: Strike[] = [];
  for (const fx of s.effects) {
    if (fx.done || fx.side !== 'enemy' || fx.effect.kind !== 'damageArea') continue;
    const warn = fx.effect.delay ?? 0;
    if (warn >= DODGE_MIN_WARN && fx.elapsed < warn) out.push({ fx, radius: fx.effect.radius, left: warn - fx.elapsed });
  }
  return out;
}

const inside = (p: Vec2, k: Strike, pad: number): boolean => Math.hypot(p.x - k.fx.pos.x, p.y - k.fx.pos.y) < k.radius + pad;
const canMove = (u: UnitState): boolean =>
  u.hp > 0 && u.siegeState === 'mobile' && u.stats.moveSpeed > 0 && u.order.type !== 'followPath' && !u.dodge && u.channelUntil === undefined;

/** 원 안에 있어 피해야 하는 내 병력 (이미 피하는 중이면 빠진다) */
function endangered(s: BattleState, strikes: Strike[], who: 'player' | 'allyAI'): UnitState[] {
  return s.units.filter((u) => u.controller === who && canMove(u) && strikes.some((k) => inside(u.pos, k, u.radius)));
}

/** 화면에 띄울 포격 경보: 가장 먼저 터질 때까지 남은 초와, 피할 수 있는 병력 수 (없으면 null) */
export function strikeAlarmOf(s: BattleState): { left: number; count: number; pos: Vec2 } | null {
  const strikes = pendingStrikes(s);
  if (!strikes.length) return null;
  const count = endangered(s, strikes, 'player').length;
  if (!count) return null;
  const first = strikes.reduce((a, b) => (b.left < a.left ? b : a));
  return { left: first.left, count, pos: first.fx.pos };
}

/** 지금 자리에서 가장 가까운 안전한 곳: 원 중심의 반대쪽부터 좌우로 벌려 가며 찾는다 */
function safeSpot(ctx: BattleCtx, u: UnitState, strikes: Strike[]): Vec2 {
  const k = strikes.filter((x) => inside(u.pos, x, u.radius)).reduce((a, b) => (b.left < a.left ? b : a));
  const c = k.fx.pos, r = k.radius + u.radius + CLEAR;
  const away = Math.hypot(u.pos.x - c.x, u.pos.y - c.y) < 1 ? u.uid : Math.atan2(u.pos.y - c.y, u.pos.x - c.x);
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  const at = (a: number): Vec2 => ({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
  for (let i = 0; i <= 8; i++) {
    for (const sign of i ? [1, -1] : [1]) {
      const p = at(away + sign * i * (Math.PI / 8));
      if (p.x < 20 || p.y < 20 || p.x > width - 20 || p.y > height - 20) continue;
      if (nav && blockedAt(nav, p)) continue;
      if (strikes.some((x) => inside(p, x, u.radius))) continue;
      return p;
    }
  }
  return at(away);
}

/** 원 안의 병력을 밖으로 뺀다. 돌려주는 값: 움직인 병력 수 */
export function commandDodge(s: BattleState, ctx: BattleCtx, who: 'player' | 'allyAI' = 'player'): number {
  const strikes = pendingStrikes(s);
  if (!strikes.length) return 0;
  const list = endangered(s, strikes, who);
  for (const u of list) {
    const until = s.time + Math.max(...strikes.filter((k) => inside(u.pos, k, u.radius)).map((k) => k.left)) + 0.2;
    const to: UnitOrder = { type: 'move', pos: safeSpot(ctx, u, strikes) };
    // 서서 지키던 병력은 터진 뒤 원래 자리로 돌아온다
    const back: UnitOrder = u.order.type === 'idle' ? { type: 'attackMove', pos: { ...(u.post ?? u.pos) } } : u.order;
    u.dodge = { until, to, back };
    u.order = to;
    u.targetUid = null; u.targetPointId = null; u.path = undefined;
  }
  return list.length;
}

export function updateDodge(s: BattleState, ctx: BattleCtx): void {
  for (const u of s.units) {
    const d = u.dodge;
    if (!d) continue;
    if (u.order !== d.to && u.order.type !== 'idle') u.dodge = undefined; // 새 명령을 받았다
    else if (s.time >= d.until) { u.order = d.back; u.dodge = undefined; }
  }
  if (!s.ally || !pendingStrikes(s).some((k) => k.fx.elapsed >= ALLY_REACT)) return;
  // 외전(아레나)은 따로 정한 규칙으로 싸운다
  if (ctx.mission.map.points.some((p) => p.bare)) return;
  commandDodge(s, ctx, 'allyAI');
}
