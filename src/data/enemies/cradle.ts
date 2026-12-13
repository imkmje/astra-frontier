import type { UnitDef } from '../../engine/types';

/**
 * 요람 수호기 (4.24, 6장) — 이 행성에 처음 내린 개척선 「요람호」의 관리 지능 「요람」이 부리는 정비 기계들.
 * 요람은 우리 기지를 "배를 갉아먹는 침입자"로 본다. 그래서 병력보다 기지를 먼저 노린다.
 * 3D 모양은 render3d/commanderModels.ts 의 전용 모델 (kit 을 쓰지 않는다).
 */
const units: UnitDef[] = [
  {
    id: 'en_rammer',
    name: '굴착 돌격기',
    description: '선체를 뚫던 굴착 기계. 길에 선 병력은 지나치고 곧장 기지로 달려가 드릴로 파고듭니다. 막아서야 멈춥니다.',
    side: 'enemy',
    tags: ['mech', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 420, armor: 3, moveSpeed: 64, attackDamage: 27, attackCooldown: 1.3, attackRange: 60, sightRange: 240, targets: ['ground', 'structure'] },
    projectile: { style: 'bullet', speed: 900, color: '#ffb24d' },
    visual: { hull: 'chevron', size: 15, color: '#8a6a3a', locomotion: 'tracks' },
    bounty: { ether: 2, alloy: 8 },
    siegeFocus: true,
    role: 'front',
  },
  {
    id: 'en_hullguard',
    name: '선체 경비기',
    description: '요람호 복도를 지키던 경비 기계. 방어막을 두르고 앞에 서서 굴착 돌격기가 지나갈 길을 엽니다.',
    side: 'enemy',
    tags: ['mech', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 380, armor: 3, maxShield: 120, shieldRegen: 8, moveSpeed: 46, attackDamage: 18, attackCooldown: 0.9, attackRange: 150, sightRange: 300, targets: ['ground', 'structure'] },
    projectile: { style: 'tracer', speed: 760, color: '#ffc46b', trailLength: 12 },
    visual: { hull: 'square', size: 14, color: '#6e5a3e', turret: { length: 12, width: 4 }, locomotion: 'legs' },
    bounty: { ether: 2, alloy: 6 },
    role: 'front',
  },
  {
    id: 'en_cradle',
    name: '관리 지능 「요람」',
    description: '첫 개척선 요람호의 심장. 배 한가운데를 뜯어 걸음을 붙인 거대한 기계로, 두꺼운 방어막을 두르고 싸우는 내내 굴착 돌격기를 내보냅니다. 체력 60% 아래에서 돌격기를 더 많이 내보내고, 30% 아래에서는 방어막 재생과 장갑을 버리고 빨라집니다.',
    side: 'enemy',
    tags: ['boss', 'mech', 'heavy', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: {
      maxHp: 10000, armor: 5, maxShield: 1200, shieldRegen: 18, moveSpeed: 20,
      attackDamage: 78, attackCooldown: 2.1, attackRange: 270, sightRange: 360, targets: ['ground', 'structure'],
    },
    projectile: { style: 'rail', speed: 2400, color: '#ffb24d', splashRadius: 60 },
    visual: { hull: 'hexagon', size: 46, color: '#5a4a32', turret: { length: 24, width: 10, barrels: 2 }, locomotion: 'legs' },
    bounty: { ether: 100, alloy: 320 },
    spawner: { unitId: 'en_rammer', count: 2, interval: 16, maxAlive: 6 },
    phases: [
      { belowHp: 0.6, spawnerMul: 1.6, radio: '요람이 격납고를 엽니다! 굴착 돌격기가 더 쏟아집니다. 기지 앞을 비우지 마십시오.',
        modifiers: [{ stat: 'shieldRegen', op: 'mul', value: 0.5 }] },
      { belowHp: 0.3, radio: '요람이 방어막과 장갑의 동력을 다리로 돌렸습니다! 빨라졌지만 막이 다시 차오르지 않습니다. 지금 끝내십시오!',
        modifiers: [{ stat: 'shieldRegen', op: 'mul', value: -1 }, { stat: 'armor', op: 'add', value: -3 }, { stat: 'moveSpeed', op: 'mul', value: 0.6 }, { stat: 'attackCooldown', op: 'mul', value: -0.3 }] },
    ],
  },
];

export default units;
