/**
 * 4.86 궤도 포격 (페이즈 2, 연합 본대). MissionDef.orbitalStrike 가 있는 작전에서만 돈다.
 * 하늘의 연합 함대가 우리 병력이 가장 많이 모인 곳을 골라 표적 원(예고가 붙은 범위 피해)을 떨어뜨린다.
 * 예고 원은 지연이 있는 damageArea 효과라 3D 쪽 예고 표시를 그대로 쓴다.
 */
import { startEffect } from './effects';
import { radioOnce } from './radio';
import { densest } from './relics';
import type { BattleCtx } from './combat';
import type { BattleState } from './types';

export const ORBITAL_WARN = 3;
/** 우리가 궤도 레이더를 가지면 예고가 이만큼 길어진다 */
export const RADAR_WARN_BONUS = 2;
/** 기지·건물에는 피해를 줄여 준다 (병력을 흩뜨리라는 규칙이지 기지를 부수는 규칙이 아니다) */
const STRUCTURE_MUL = 0.4;

export function playerHasRadar(s: BattleState, ctx: BattleCtx): boolean {
  return ctx.mission.map.points.some((p) => p.relic === 'radar' && s.points[p.id]?.owner === 'player');
}

export function spotterAlive(s: BattleState, id: string | undefined): boolean {
  return !!id && s.units.some((u) => u.side === 'enemy' && u.hp > 0 && u.defId === id);
}

export function updateOrbital(s: BattleState, ctx: BattleCtx): void {
  const o = ctx.mission.orbitalStrike;
  if (!o || s.outcome !== 'running') return;
  if (s.orbitalNext === undefined) {
    s.orbitalNext = o.start;
    return;
  }
  if (s.time < s.orbitalNext) return;
  const at = densest(s, 'enemy');
  if (!at) { s.orbitalNext = s.time + 2; return; }
  const spot = spotterAlive(s, o.spotterUnitId);
  s.orbitalNext = s.time + o.interval * (spot ? o.spotterMul ?? 0.6 : 1);
  const radar = playerHasRadar(s, ctx);
  const warn = (o.warn ?? ORBITAL_WARN) + (radar ? RADAR_WARN_BONUS : 0);
  startEffect(s, { kind: 'damageArea', radius: o.radius, damage: o.damage, delay: warn, siegeMultiplier: STRUCTURE_MUL }, 'enemy', at, 0, 1);
  radioOnce(s, 'orbital_first', '관제', `궤도 포격 예고! 붉은 원 안의 병력은 ${warn}초 안에 흩어지십시오. 위쪽의 「피하기」를 누르면 한꺼번에 물러납니다.${o.spotterUnitId ? ' 궤도 관측병이 살아 있으면 포격이 더 자주 옵니다.' : ''}`, 'warn');
  if (radar) radioOnce(s, 'orbital_radar', '관제', '궤도 레이더로 포격 궤적을 먼저 잡고 있습니다. 예고가 길어집니다.', 'good');
  else if (spot) radioOnce(s, 'orbital_spot', '하나', '관측병이 좌표를 부르고 있어요. 저 사람부터 막아야 해요!', 'warn');
}
