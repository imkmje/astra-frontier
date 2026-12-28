/**
 * 5.141 이긴 순간의 장면: 결정타가 난 자리를 비추고, 남은 적은 등을 돌려 달아난다.
 * 승패가 정해지고 전투 계산이 멈춘 뒤에만 쓴다. 성적은 그 전에 적어 두므로 보상과 기록에는 영향이 없다.
 */
import { evacShipSpot } from './evacShip';
import type { BattleCtx } from './combat';
import { travel } from './simulation';
import type { BattleState, Vec2 } from './types';

/** 이기는 순간 비출 자리: 방금 쓰러뜨린 보스 → 마지막 목표 지점(부순 곳·차지한 곳·버틴 곳) → 끝까지 지킨 기지. 마땅한 곳이 없으면 화면을 옮기지 않는다 */
export function victorySpot(s: BattleState, ctx: BattleCtx): Vec2 | null {
  if (s.bossFell && s.time - s.bossFell.at < 2) return { x: s.bossFell.x, y: s.bossFell.y };
  const last = ctx.mission.objectives[ctx.mission.objectives.length - 1];
  const id = last && 'pointId' in last ? last.pointId : undefined;
  if (last?.type === 'escape') return { ...(evacShipSpot(ctx.mission)?.pos ?? last.zone.pos) };
  if (id) return ctx.pointDefs.get(id)?.pos ?? null;
  return last?.type === 'holdOut' ? ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? null : null;
}

/** 적은 저마다 우리 기지에서 먼 쪽 가장자리로 달아나고(바위는 돌아간다), 우리 병력은 멈춰 선다 */
export function fleeStep(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.outcome !== 'victory') return;
  const { width: W, height: H, points } = ctx.mission.map;
  const from = points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: H / 2 };
  for (const u of s.units) {
    u.targetUid = null; u.targetPointId = null; u.muzzleFlash = 0;
    if (u.side !== 'enemy' || u.hp <= 0 || u.stats.moveSpeed <= 0) { u.vel = { x: 0, y: 0 }; continue; }
    const a = Math.atan2(u.pos.y - from.y, u.pos.x - from.x);
    const goal = { x: Math.min(W - 40, Math.max(40, u.pos.x + Math.cos(a) * 900)), y: Math.min(H - 40, Math.max(40, u.pos.y + Math.sin(a) * 900)) };
    travel(s, ctx, u, goal, Math.max(70, u.stats.moveSpeed * 1.25), dt);
    if (u.vel.x || u.vel.y) {
      const d = Math.atan2(u.vel.y, u.vel.x) - u.facing, turn = Math.atan2(Math.sin(d), Math.cos(d)), step = Math.sign(turn) * Math.min(Math.abs(turn), 7 * dt);
      u.facing += step; u.turretAngle = u.facing;
    }
  }
}
