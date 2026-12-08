import type { UnitDef } from '../engine/types';

/** 스킬로만 불러내는 병종 (생산 목록에 나오지 않는다, 1.1.0) */
export const summons: UnitDef[] = [
  {
    id: 'mrg_autoTurret',
    name: '자동 포탑',
    description: '모르간의 [자동 포탑 투하]로 떨어지는 임시 포탑. 40초 뒤 스스로 해체된다.',
    side: 'player',
    tags: ['structure', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    lifetime: 40,
    stats: { maxHp: 500, armor: 3, moveSpeed: 0, attackDamage: 14, attackCooldown: 0.6, attackRange: 260, targets: ['ground', 'structure'], sightRange: 280 },
    projectile: { style: 'tracer', speed: 900, color: '#b6ffbf', trailLength: 12 },
    visual: { hull: 'hexagon', size: 13, turret: { length: 15, width: 3, barrels: 2 } },
    role: 'front',
  },
];
