/**
 * 5.123 기지 엄호 — 병력을 멀리 내보내는 두 사령관(아스테르·아이언클레드)의 본기지를 저절로 지킨다.
 * 본기지 곁에 적이 들어오면 정해진 간격마다 적이 가장 많이 모인 곳에 포탄 한 발을 떨어뜨린다.
 * 내가 고른 주력 사령관에게만 있고, 동력·자원을 쓰지 않으며, 교리를 바꿔도 그대로다.
 */
import { type BattleCtx, dist2 } from './combat';
import { startEffect } from './effects';
import { sound } from './fx';
import type { BattleState, Id, Vec2 } from './types';

export interface BaseGuard { every: number; reach: number; radius: number; damage: number }
export const BASE_GUARD: Record<Id, BaseGuard> = {
  aster: { every: 2.5, reach: 420, radius: 60, damage: 70 },
  ironclad: { every: 3, reach: 460, radius: 60, damage: 90 },
};

/** 포탄이 떨어질 곳: 본기지 곁의 적 가운데 둘레에 적이 가장 많은 적 (없으면 null) */
export function guardSpot(s: BattleState, base: Vec2, g: BaseGuard): Vec2 | null {
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && dist2(e.pos, base) <= g.reach * g.reach);
  let best: Vec2 | null = null, n = 0;
  for (const e of foes) {
    let k = 0;
    for (const f of foes) if (dist2(f.pos, e.pos) <= g.radius * g.radius) k++;
    if (k > n) { n = k; best = e.pos; }
  }
  return best && { x: best.x, y: best.y };
}

export function updateBaseGuard(s: BattleState, ctx: BattleCtx): void {
  const g = BASE_GUARD[s.loadout.mainCommanderId];
  if (!g || s.time < (s.baseGuardNext ?? 0)) return;
  // 외전(아레나)의 본진은 bare 라 받지 않는다: 그쪽은 모두 같은 조건으로 싸운다
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (!base || base.bare || (s.points[base.id]?.hp ?? 0) <= 0) return;
  const at = guardSpot(s, base.pos, g);
  if (!at) return;
  s.baseGuardNext = s.time + g.every;
  startEffect(s, { kind: 'bombardment', shells: 1, interval: 1, spread: 0, shellRadius: g.radius, damagePerShell: g.damage }, 'player', at, 0, 1);
  sound(s, 'shotHeavy', at);
}
