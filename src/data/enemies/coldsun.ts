import type { UnitDef } from '../../engine/types';

/**
 * 식은 해 (5.47, 19장) — 빛을 다 빼앗기고 식은 해의 껍질과 불똥. 아귀는 본디 이 해였다.
 * 특징: 때린 상대를 식혀 느리게 만들고, 빼앗은 온기로 조금씩 제 몸을 메운다. 갑옷도 보호막도 얇아 불러 모아 치면 잘 부서진다.
 * 3D 외형은 render3d/coldsunModels.ts (꺼진 해와 같은 검은 돌껍질과 틈새 불씨).
 */
const common = { side: 'enemy', cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1 } as const;
const units: UnitDef[] = [
  {
    ...common,
    id: 'en_coldMote',
    name: '식은 불똥',
    description: '식은 해에서 떨어져 나온 작은 돌 불씨. 떼로 굴러와 부딪히고, 닿은 쪽을 식혀 느리게 합니다. 하나하나는 약합니다.',
    tags: ['infantry', 'light'],
    stats: { maxHp: 120, armor: 0, moveSpeed: 84, attackDamage: 11, attackCooldown: 0.8, attackRange: 36, sightRange: 260, chill: 0.08 },
    projectile: { style: 'tracer', speed: 0, color: '#ff9a55', cleave: { radius: 38, arc: 60 } },
    visual: { hull: 'circle', size: 10, color: '#2c2624', locomotion: 'hover' },
    bounty: { ether: 1 },
    role: 'front',
  },
  {
    ...common,
    id: 'en_coldHusk',
    name: '식은 껍데기',
    description: '해의 굳은 껍질이 사람 모양으로 뭉쳐 걷는 돌덩이. 두 주먹을 모아 땅을 내리쳐 둘레를 한꺼번에 식힙니다. 느리니 멀리서 먼저 깎으십시오.',
    tags: ['heavy', 'armored'],
    stats: { maxHp: 1350, armor: 4, moveSpeed: 38, attackDamage: 46, attackCooldown: 1.8, attackRange: 62, sightRange: 270, lifesteal: 0.15, chill: 0.15 },
    projectile: { style: 'tracer', speed: 0, color: '#ff8a45', cleave: { radius: 80, arc: 90 } },
    visual: { hull: 'hexagon', size: 20, color: '#2c2624', locomotion: 'legs' },
    bounty: { ether: 5, alloy: 20 },
    role: 'front',
  },
  {
    ...common,
    id: 'en_sunHand',
    name: '문을 움켜쥔 「해였던 손」',
    description: '식은 해가 문틈으로 밀어 넣은 거대한 돌손. 거의 움직이지 않지만 손바닥으로 넓은 자리를 내리치고, 싸우는 내내 식은 불똥을 떨굽니다. 체력 60% 아래에서 불똥을 더 떨구고, 30% 아래에서는 손가락 힘이 풀려 받는 피해가 늘어납니다. 죽이는 싸움이 아니라 손아귀를 푸는 싸움입니다.',
    tags: ['boss', 'heavy', 'armored'],
    stats: { maxHp: 19000, armor: 5, moveSpeed: 13, attackDamage: 95, attackCooldown: 2.6, attackRange: 240, sightRange: 380, chill: 0.15 },
    projectile: { style: 'shell', speed: 900, color: '#ff9a50', splashRadius: 85, arc: true, trailLength: 10 },
    visual: { hull: 'hexagon', size: 46, color: '#241e1c', turret: { length: 20, width: 12 }, locomotion: 'legs' },
    bounty: { ether: 120, alloy: 360 },
    spawner: { unitId: 'en_coldMote', count: 4, interval: 16, maxAlive: 12 },
    phases: [
      { belowHp: 0.6, spawnerMul: 1.5, radio: '손가락 틈에서 불똥이 더 쏟아집니다! 앞줄로 불똥을 막고, 화력은 손에 모으십시오.', modifiers: [] },
      { belowHp: 0.3, radio: '손아귀가 풀리고 있습니다! 지금 밀어내면 문을 놓습니다!',
        modifiers: [{ stat: 'armor', op: 'add', value: -5 }, { stat: 'attackCooldown', op: 'mul', value: -0.15 }] },
    ],
  },
];

export default units;
