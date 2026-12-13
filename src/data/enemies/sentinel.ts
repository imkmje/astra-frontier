import type { UnitDef } from '../../engine/types';

/**
 * 파수대 (4.0, 3장) — 잿빛 고원 아래 잠들어 있던 고대 수호 기계. 흑요석 결정 몸체에 불씨 빛 핵.
 * 특징: 모두 보호막을 두르고 다시 채운다(조금씩 긁으면 소용없다 → 한꺼번에 몰아 때려야 한다).
 * 작은 파편 수호체는 쓰러질 때 터진다(뭉친 보병 주의).
 * 3D 외형은 위상 결정 모델 틀을 흑요석·불씨 색으로 빌려 쓴다 (visual.kit).
 */
const units: UnitDef[] = [
  {
    id: 'en_shard',
    name: '파편 수호체',
    description: '사람만 한 흑요석 조각 병사. 약하지만 보호막을 두르고, 쓰러질 때 파편이 터져 주변을 다치게 합니다.',
    side: 'enemy',
    tags: ['infantry', 'mech', 'light'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 90, armor: 0, maxShield: 30, shieldRegen: 6, moveSpeed: 76, attackDamage: 9, attackCooldown: 0.7, attackRange: 110, sightRange: 260, echoPulse: 0.35 },
    projectile: { style: 'tracer', speed: 720, color: '#ff8a4a', trailLength: 10 },
    visual: { hull: 'diamond', size: 11, color: '#3a2a30', locomotion: 'foot', kit: 'phase' },
    bounty: { ether: 1 },
  },
  {
    id: 'en_spear',
    name: '창날 부유체',
    description: '떠다니며 멀리서 불씨 창을 꽂는 흑요석 조각. 한 발이 아픕니다. 보호막이 두꺼워 집중 공격으로 벗겨야 합니다.',
    side: 'enemy',
    tags: ['mech', 'light'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 220, armor: 1, maxShield: 80, shieldRegen: 10, moveSpeed: 52, attackDamage: 30, attackCooldown: 1.5, attackRange: 260, sightRange: 320 },
    projectile: { style: 'rail', speed: 1400, color: '#ff6a2e' },
    visual: { hull: 'capsule', size: 13, color: '#3a2a30', turret: { length: 14, width: 3 }, locomotion: 'hover', kit: 'phase' },
    bounty: { ether: 2 },
    role: 'back',
  },
  {
    id: 'en_colossus',
    name: '방벽 거상',
    description: '두 다리로 걷는 흑요석 거상. 두꺼운 장갑 위에 큰 보호막을 두르고 앞장섭니다. 보호막이 벗겨진 틈을 노리십시오.',
    side: 'enemy',
    tags: ['mech', 'armored', 'heavy'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 1200, armor: 4, maxShield: 400, shieldRegen: 20, moveSpeed: 34, attackDamage: 30, attackCooldown: 1.2, attackRange: 80, sightRange: 260 },
    projectile: { style: 'bullet', speed: 560, color: '#ffb07a' },
    visual: { hull: 'hexagon', size: 21, color: '#2e2228', locomotion: 'legs', kit: 'phase' },
    bounty: { ether: 5, alloy: 20 },
    role: 'front',
  },
  {
    id: 'en_obelisk',
    name: '공명 오벨리스크',
    description: '천천히 기어 오는 흑요석 포대. 아주 멀리서 땅을 울리는 포탄을 떨어뜨려 뭉친 병력과 건물을 부숩니다.',
    side: 'enemy',
    tags: ['mech', 'siege'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 520, armor: 2, maxShield: 150, shieldRegen: 10, moveSpeed: 30, attackDamage: 46, attackCooldown: 3, attackRange: 330, sightRange: 360, targets: ['ground', 'structure'] },
    projectile: { style: 'shell', speed: 340, color: '#ff7a3a', splashRadius: 50, arc: true, trailLength: 14 },
    visual: { hull: 'square', size: 16, color: '#2e2228', turret: { length: 18, width: 6 }, locomotion: 'tracks', kit: 'phase' },
    bounty: { ether: 4, alloy: 10 },
    role: 'back',
  },
  {
    id: 'en_archon',
    name: '성소 문지기 「아르콘」',
    description: '성소를 지키는 거대한 흑요석 수호신. 보호막이 아주 두껍고 빨리 차며, 싸우는 내내 파편 수호체를 불러냅니다. 체력 60% 아래에서 보호막이 더 빨리 차고 부하를 더 부르며, 30% 아래에서는 공격이 빨라집니다.',
    side: 'enemy',
    tags: ['boss', 'mech', 'heavy', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: {
      maxHp: 7000, armor: 4, maxShield: 600, shieldRegen: 16, moveSpeed: 20,
      attackDamage: 60, attackCooldown: 2.4, attackRange: 240, sightRange: 340,
    },
    projectile: { style: 'beam', speed: 2000, color: '#ff5a2a' },
    visual: { hull: 'hexagon', size: 42, color: '#2a1e24', turret: { length: 22, width: 10 }, locomotion: 'legs', kit: 'phase' },
    bounty: { ether: 80, alloy: 260 },
    spawner: { unitId: 'en_shard', count: 3, interval: 12, maxAlive: 9 },
    phases: [
      { belowHp: 0.6, spawnerMul: 1.5, radio: '아르콘의 핵이 달아오릅니다! 보호막이 더 빨리 차고, 파편을 더 많이 부릅니다.',
        modifiers: [{ stat: 'shieldRegen', op: 'add', value: 18 }] },
      { belowHp: 0.3, radio: '아르콘의 껍데기가 갈라졌습니다! 공격이 빨라졌지만 지금이 기회입니다 — 전부 쏟아부으십시오!',
        modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.25 }, { stat: 'moveSpeed', op: 'mul', value: 0.5 }] },
    ],
  },
];

export default units;
