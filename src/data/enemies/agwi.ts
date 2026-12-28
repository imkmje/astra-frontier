import type { UnitDef } from '../../engine/types';

/**
 * 아귀 (4.61, 7장) — 하늘문 너머의 굶주림. 몸 전체는 건너오지 못하고 "손"과 "목소리"만 문틈으로 넘어온다.
 * 허기 무리(4장)의 어버이라 흡혈·냉기를 함께 쓴다. 손은 땅을 뚫고 나와 앞줄을 붙잡고, 목소리는 멀리서 식게 한다.
 * 본체는 문에 반쯤 걸려 거의 움직이지 않는 대신 아주 단단하고, 싸우는 내내 손을 내민다.
 * 3D 외형은 render3d/agwiModels.ts 의 전용 모양(4.63).
 */
const units: UnitDef[] = [
  {
    id: 'en_grasp',
    name: '아귀의 손',
    description: '땅을 뚫고 올라온 거대한 손. 느리지만 단단하고, 움켜쥔 것의 체력을 빨아 제 몸을 메웁니다. 앞줄로 막고 뒤에서 녹이십시오.',
    side: 'enemy',
    tags: ['bio', 'heavy', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 1500, armor: 3, moveSpeed: 48, attackDamage: 46, attackCooldown: 1.5, attackRange: 70, sightRange: 280, lifesteal: 0.45 },
    projectile: { style: 'bullet', speed: 900, color: '#ff8a7a' },
    visual: { hull: 'hexagon', size: 20, color: '#2a1216', locomotion: 'legs' },
    bounty: { ether: 5, alloy: 20 },
    role: 'front',
  },
  {
    id: 'en_voice',
    name: '아귀의 목소리',
    description: '문틈에서 흘러나온 속삭임이 뭉친 덩어리. 멀리서 온기를 빼앗아 맞은 쪽을 크게 느리게 합니다. 몸은 약하니 먼저 끊으십시오.',
    side: 'enemy',
    tags: ['bio', 'light'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 340, armor: 0, moveSpeed: 54, attackDamage: 20, attackCooldown: 1.1, attackRange: 300, sightRange: 340, lifesteal: 0.3, chill: 0.18 },
    projectile: { style: 'beam', speed: 2000, color: '#ff9e8c' },
    visual: { hull: 'capsule', size: 14, color: '#2a1216', turret: { length: 10, width: 3 }, locomotion: 'hover' },
    bounty: { ether: 3 },
    role: 'back',
  },
  {
    id: 'en_agwi',
    name: '문 너머의 「아귀」',
    description: '하늘문에서 반쯤 빠져나온 거대한 입과 팔. 거의 움직이지 않지만 아주 단단하고, 멀리까지 내려치며, 싸우는 내내 아귀의 손을 내밉니다. 체력 66% 아래에서 손을 더 내밀고 흡혈이 강해지며, 33% 아래에서는 문이 닫히려 해 몸부림치며 공격이 빨라집니다. 나온 지 3분이 지나면 봉인석에 끌려 체력이 저절로 조금씩 줄어듭니다.',
    side: 'enemy',
    tags: ['boss', 'bio', 'heavy', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: {
      maxHp: 12000, armor: 5, moveSpeed: 12,
      attackDamage: 70, attackCooldown: 2.4, attackRange: 320, sightRange: 380, lifesteal: 0.25, chill: 0.12,
    },
    projectile: { style: 'shell', speed: 480, color: '#ff6a5a', splashRadius: 70, arc: true, trailLength: 14 },
    visual: { hull: 'hexagon', size: 52, color: '#200c10', turret: { length: 24, width: 12 }, locomotion: 'legs' },
    bounty: { ether: 120, alloy: 400 },
    stays: true,
    wither: { after: 180, perSec: 0.002, radio: '봉인석이 아귀를 문 안으로 끌어당깁니다! 이제 아귀의 체력이 저절로 조금씩 줄어듭니다. 기지를 지키면서 병력을 모아 끝을 내십시오.' },
    spawner: { unitId: 'en_grasp', count: 1, interval: 26, maxAlive: 3, guard: true },
    phases: [
      { belowHp: 0.66, spawnerMul: 1.6, radio: '아귀가 문틈을 더 벌립니다! 손이 더 많이 나오고 흡혈이 세졌습니다. 손부터 끊어 먹이를 막으십시오.',
        modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.2 }] },
      { belowHp: 0.33, radio: '봉인이 다시 조여듭니다! 아귀가 몸부림칩니다. 공격이 빨라졌지만, 지금 밀어 넣으면 문이 닫힙니다!',
        modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.3 }] },
    ],
  },
];

export default units;
