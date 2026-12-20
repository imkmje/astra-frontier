/** 유닛 생성 (생산·소환·웨이브 공용) */
import { unitById } from '../data/registry';
import { resolveUnitStats } from './stats';
import { ultContext } from './ultPower';
import { queenSize } from './archeDoc';
import type { BattleState, Controller, Id, Side, UnitOrder, UnitState, Vec2 } from './types';

export function spawnUnit(
  s: BattleState, unitId: Id, side: Side, controller: Controller, pos: Vec2,
  order: UnitOrder = { type: 'idle' }, waveId: Id | null = null,
): UnitState | null {
  const def = unitById.get(unitId);
  if (!def) {
    console.warn(`[spawn] 알 수 없는 유닛 '${unitId}'`);
    return null;
  }
  // 5.2 궁극기가 불러낸 아군: 레벨 보정만큼 체력·공격력 (버프로 붙여 두어 스탯을 다시 계산해도 남는다)
  const ult = side === 'player' ? ultContext() : null;
  const ultBuff = ult && ult.mul > 1.0001
    ? { key: 'ultLevel', until: 1e9, modifiers: [
        { stat: 'maxHp' as const, op: 'mul' as const, value: ult.mul - 1 },
        { stat: 'attackDamage' as const, op: 'mul' as const, value: ult.mul - 1 }] }
    : null;
  const { stats, siegeMul } = resolveUnitStats(def, ultBuff ? [...s.modifiers[controller], ...ultBuff.modifiers] : s.modifiers[controller], 0);
  const facing = side === 'player' ? 0 : Math.PI;
  const u: UnitState = {
    uid: s.nextId++, defId: unitId, side, controller,
    pos: { x: pos.x, y: pos.y }, vel: { x: 0, y: 0 }, radius: def.visual.size,
    facing, turretAngle: facing,
    hp: stats.maxHp, shield: stats.maxShield ?? 0, cooldown: 0,
    targetUid: null, targetPointId: null, order, spawnedAt: s.time,
    hitFlash: 0, muzzleFlash: 0, recoil: 0, slowUntil: 0, slowFactor: 1,
    stats, siegeMul, buffs: ultBuff ? [ultBuff] : [], stillFor: 0, holding: false, siegeState: 'mobile', siegeTimer: 0, pendingOrder: null, retargetAt: 0, lastAttacker: null, waveId,
  };
  if (def.stealth) { u.veiledUntil = 1e9; u.revealAt = def.stealth; }
  queenSize(s, u, def.tags.includes('bio')); // 아르케 「여왕 개체」 교리
  s.units.push(u);
  return u;
}
