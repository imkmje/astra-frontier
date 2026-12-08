import type { UnitDef } from '../engine/types';

/**
 * 방어 시설 (0.12.0) — 사령관과 상관없이 누구나 지을 수 있다.
 * 기지나 아군이 가진 지점 근처에만, 동시에 DEFENSE_LIMIT 개까지. 움직이지 않고 다가온 적을 쏜다.
 */
export const defenses: UnitDef[] = [
  {
    id: 'df_turret',
    name: '방어 포탑',
    description: '가까이 온 적을 빠르게 쏘는 기관포 포탑. 짓는 데 6초. 움직일 수 없고, 선택·이동 명령을 받지 않는다.',
    side: 'player',
    tags: ['structure', 'armored'],
    cost: { alloy: 150, ether: 0 },
    buildTime: 6,
    unlockLevel: 1,
    stats: { maxHp: 900, armor: 4, moveSpeed: 0, attackDamage: 18, attackCooldown: 0.7, attackRange: 280, targets: ['ground', 'structure'], sightRange: 300 },
    projectile: { style: 'tracer', speed: 900, color: '#bfefff', trailLength: 14 },
    visual: { hull: 'hexagon', size: 16, turret: { length: 18, width: 4, barrels: 2 } },
    role: 'front',
  },
  {
    id: 'df_mortar',
    name: '박격 포대',
    description: '멀리서 포탄을 떨어뜨려 뭉친 적을 한꺼번에 때리는 포대. 가까운 적에게는 약하니 포탑과 함께 두세요. 짓는 데 9초.',
    side: 'player',
    tags: ['structure', 'armored'],
    cost: { alloy: 200, ether: 30 },
    buildTime: 9,
    unlockLevel: 1,
    stats: { maxHp: 600, armor: 2, moveSpeed: 0, attackDamage: 40, attackCooldown: 3, attackRange: 440, targets: ['ground', 'structure'], sightRange: 460 },
    projectile: { style: 'shell', speed: 420, color: '#ffd27a', trailLength: 8, splashRadius: 60, arc: true },
    visual: { hull: 'square', size: 15, turret: { length: 16, width: 6 } },
    role: 'back',
  },
];
