import type { UnitDef } from '../../engine/types';

/**
 * 빈 갑옷 (5.46, 18장) — 태양족의 고향 거울 도시에 남은 의장 갑옷들. 입은 이는 떠났고, 순찰하라는 명령만 남아 걷는다.
 * 특징: 앞을 방패로 막고, 뒤에서 화살을 쏘고, 옆으로 기병이 돈다. 보호막도 흡혈도 없는 정직한 군대라 옆과 뒤가 약점이다.
 */
const common = { side: 'enemy', cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1 } as const;
const units: UnitDef[] = [
  {
    ...common,
    id: 'en_hollowGuard',
    name: '빈 갑옷 방패병',
    description: '큰 방패를 앞세우고 줄지어 걷는 주인 없는 갑옷. 앞에서 날아온 공격을 30% 막습니다. 옆이나 뒤에서 치면 그대로 들어갑니다.',
    tags: ['infantry', 'armored'],
    stats: { maxHp: 560, armor: 3, moveSpeed: 46, attackDamage: 26, attackCooldown: 1.1, attackRange: 44, sightRange: 270, frontGuard: 0.3 },
    projectile: { style: 'tracer', speed: 0, color: '#bcd4e6', cleave: { radius: 48, arc: 45 } },
    visual: { hull: 'square', size: 13, color: '#6b6250', locomotion: 'foot' },
    bounty: { ether: 3 },
    role: 'front',
  },
  {
    ...common,
    id: 'en_hollowArcher',
    name: '빈 갑옷 궁수',
    description: '방패병 뒤에서 식은 화살을 쏘는 주인 없는 갑옷. 멀리서 쏘지만 몸이 약합니다. 먼저 노리면 대열이 무너집니다.',
    tags: ['infantry', 'light'],
    stats: { maxHp: 230, armor: 1, moveSpeed: 50, attackDamage: 27, attackCooldown: 1.6, attackRange: 300, sightRange: 340 },
    projectile: { style: 'bullet', speed: 780, color: '#cfe6f5', trailLength: 14 },
    visual: { hull: 'triangle', size: 12, color: '#6b6250', locomotion: 'foot' },
    bounty: { ether: 2 },
    role: 'back',
  },
  {
    ...common,
    id: 'en_hollowRider',
    name: '빈 갑옷 기병',
    description: '네발 기계를 탄 빠른 창기병. 대열 옆으로 돌아 들어와 여럿을 한꺼번에 찌릅니다. 뒤쪽 병력을 지킬 앞줄을 남겨 두십시오.',
    tags: ['mech', 'armored'],
    stats: { maxHp: 860, armor: 2, moveSpeed: 80, attackDamage: 44, attackCooldown: 1.4, attackRange: 60, sightRange: 300 },
    projectile: { style: 'tracer', speed: 0, color: '#bcd4e6', cleave: { radius: 62, arc: 40 } },
    visual: { hull: 'capsule', size: 18, color: '#6b6250', locomotion: 'legs' },
    bounty: { ether: 4 },
    role: 'front',
  },
  {
    ...common,
    id: 'en_lastKnight',
    name: '마지막 기사 「카르 오르덴」',
    description: '모두를 문으로 떠나보내고 홀로 남아 꺼진 해를 지켜 온 태양족 기사. 대검을 크게 휘둘러 여럿을 베고, 싸우는 내내 빈 갑옷 방패병을 일으켜 세웁니다. 체력 60% 아래에서 갑옷을 더 자주 일으키고, 30% 아래에서는 가슴의 불씨를 태워 빨라지는 대신 장갑이 벗겨집니다.',
    tags: ['boss', 'infantry', 'heavy', 'armored'],
    stats: { maxHp: 17500, armor: 4, moveSpeed: 34, attackDamage: 110, attackCooldown: 1.9, attackRange: 95, sightRange: 380 },
    projectile: { style: 'tracer', speed: 0, color: '#ffb45a', cleave: { radius: 120, arc: 60 } },
    visual: { hull: 'hexagon', size: 18, color: '#4a4438', locomotion: 'foot' },
    bounty: { ether: 110, alloy: 340 },
    spawner: { unitId: 'en_hollowGuard', count: 2, interval: 20, maxAlive: 4 },
    phases: [
      { belowHp: 0.6, spawnerMul: 1.5, radio: '오르덴이 갑옷을 더 자주 일으킵니다! 방패병은 옆에서 치고, 화력은 오르덴에게 모으십시오.', modifiers: [] },
      { belowHp: 0.3, radio: '가슴의 불씨가 타오릅니다! 오르덴이 빨라졌지만 장갑이 벗겨졌습니다. 지금 끝내십시오!',
        modifiers: [{ stat: 'armor', op: 'add', value: -4 }, { stat: 'moveSpeed', op: 'mul', value: 0.35 }, { stat: 'attackCooldown', op: 'mul', value: -0.25 }] },
    ],
  },
];

export default units;
