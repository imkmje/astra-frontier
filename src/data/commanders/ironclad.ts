import type { CommanderDef } from '../../engine/types';

const commander: CommanderDef = {
  id: 'ironclad',
  name: '아이언클레드',
  title: '공성 기갑 사령관',
  description:
    '두터운 장갑과 장거리 화력으로 전선을 요새화하는 공성 전문가. 방벽과 포격으로 적의 진격을 가로막고 천천히 압살한다.',
  themeColor: '#f0a03c',
  order: 2,
  startingSquad: [{ unitId: 'icl_scoutCar', count: 4 }],
  passive: {
    id: 'icl_siegeDoctrine',
    name: '공성 교리',
    description: '모든 아군의 장갑과 방어막이 15% 증가하고, 공성 병종의 구조물 대상 피해가 25% 증가한다.',
    modifiers: [
      { stat: 'armor', op: 'mul', value: 0.15 },
      { stat: 'maxShield', op: 'mul', value: 0.15 },
      { stat: 'siegeDamage', op: 'mul', value: 0.25, filter: { tagsAny: ['siege'] } },
    ],
  },
  units: [
    {
      id: 'icl_scoutCar',
      name: '경장갑 정찰차',
      description: '빠르고 저렴한 경장갑 차량. 시야가 넓어 전선 정찰과 견제에 적합하다.',
      side: 'player',
      tags: ['vehicle', 'light'],
      cost: { alloy: 100, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: {
        maxHp: 220, armor: 2, moveSpeed: 90, attackDamage: 11, attackCooldown: 0.5, attackRange: 160, sightRange: 300,
      },
      projectile: { style: 'bullet', speed: 560, color: '#ffd9a0', trailLength: 10, splashRadius: 0 },
      visual: { hull: 'chevron', size: 12, turret: { length: 10, width: 3 }, locomotion: 'wheels' },
    },
    {
      id: 'icl_siegeWalker',
      name: '공성 보행기갑',
      description: '곡사 포를 탑재한 중형 보행 기갑. 적 구조물에 특히 강하며 범위 피해를 준다.',
      side: 'player',
      tags: ['mech', 'siege', 'armored'],
      cost: { alloy: 160, ether: 0 },
      buildTime: 10,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: {
        maxHp: 450, armor: 4, moveSpeed: 40, attackDamage: 42, attackCooldown: 2.4, attackRange: 280, targets: ['ground', 'structure'], sightRange: 320,
      },
      projectile: { style: 'shell', speed: 380, color: '#f0a03c', trailLength: 14, splashRadius: 45, arc: true },
      visual: { hull: 'square', size: 16, turret: { length: 18, width: 5 }, locomotion: 'legs' },
    },
    {
      id: 'icl_repairDrone',
      name: '수리 드론',
      description: '주변 아군 기계 병력을 지속적으로 수리하는 지원 드론. 공격은 하지 않는다.',
      side: 'player',
      tags: ['drone', 'support', 'light'],
      cost: { alloy: 90, ether: 10 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: {
        maxHp: 100, armor: 0, moveSpeed: 70, attackDamage: 0, attackCooldown: 1, attackRange: 0, healPerSecond: 12, healRange: 130, sightRange: 220,
      },
      projectile: { style: 'beam', speed: 0, color: '#8dffb0', trailLength: 0, splashRadius: 0 },
      visual: { hull: 'hexagon', size: 8, color: '#8dffb0', locomotion: 'hover' },
    },
    {
      id: 'icl_railTank',
      name: '장거리 레일건 전차',
      description: '초장거리에서 장갑을 꿰뚫는 레일 탄을 발사하는 중전차. 느리지만 한 발의 위력이 압도적이다.',
      side: 'player',
      tags: ['vehicle', 'siege', 'heavy', 'armored'],
      cost: { alloy: 200, ether: 60 },
      buildTime: 14,
      unlockLevel: 5,
      deployMode: 'factory',
      stats: {
        maxHp: 600, armor: 6, maxShield: 150, shieldRegen: 5, moveSpeed: 32, attackDamage: 160, attackCooldown: 4.5, attackRange: 460, targets: ['ground', 'structure'], sightRange: 480,
      },
      projectile: { style: 'rail', speed: 1400, color: '#fff0c4', trailLength: 60, splashRadius: 0 },
      visual: { hull: 'capsule', size: 21, turret: { length: 30, width: 6, barrels: 1 }, locomotion: 'tracks' },
    },
  ],
  skills: [
    {
      id: 'icl_energyBarrier',
      name: '에너지 방벽 전개',
      description: '지정 지점에 에너지 방벽을 12초간 전개해 적의 공격을 흡수한다.',
      cooldown: 55,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', maxRange: 700, previewRadius: 130 },
      effects: [{ kind: 'barrier', radius: 130, hp: 900, duration: 12 }],
      fx: { shake: 0.2, particles: 'energy', color: '#f0a03c' },
      glyph: '⬡',
    },
    {
      id: 'icl_carpetBombardment',
      name: '전술 포격 융단',
      description: '지정 지점 일대에 궤도 포격을 연속으로 퍼부어 넓은 지역을 초토화한다.',
      cooldown: 80,
      etherCost: 55,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [
        { kind: 'bombardment', shells: 14, interval: 0.25, spread: 170, shellRadius: 55, damagePerShell: 60 },
      ],
      fx: { shake: 0.6, flash: false, particles: 'smoke', color: '#ff8a3c' },
      glyph: '✹',
    },
    {
      id: 'icl_armorOvercharge',
      name: '기갑 과충전',
      description: '모든 아군 차량과 기갑의 공격 속도와 이동 속도를 10초간 크게 높인다.',
      cooldown: 100,
      etherCost: 40,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [
        {
          kind: 'buff',
          duration: 10,
          modifiers: [
            { stat: 'attackCooldown', op: 'mul', value: -0.3, filter: { tagsAny: ['vehicle', 'mech'] } },
            { stat: 'moveSpeed', op: 'mul', value: 0.25, filter: { tagsAny: ['vehicle', 'mech'] } },
          ],
        },
      ],
      fx: { shake: 0.3, flash: true, particles: 'sparks', color: '#ffc46b' },
      glyph: '⚡',
    },
  ],
  deputy: {
    passive: {
      id: 'icl_deputyPlating',
      name: '보강 장갑판',
      description: '모든 아군의 최대 체력이 6% 증가한다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.06 }],
    },
    skill: {
      id: 'icl_emergencyRepair',
      name: '긴급 수리 장',
      description: '전 아군 병력의 체력을 즉시 150 회복시킨다.',
      cooldown: 60,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'global' },
      effects: [{ kind: 'heal', amount: 150 }],
      fx: { particles: 'energy', color: '#8dffb0' },
      glyph: '✚',
    },
  },
  levels: [
    {
      level: 1,
      perks: [
        { type: 'unlockUnit', unitId: 'icl_scoutCar' },
        { type: 'unlockSkill', skillId: 'icl_energyBarrier' },
      ],
    },
    {
      level: 2,
      perks: [
        { type: 'unlockUnit', unitId: 'icl_siegeWalker' },
        { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 합금 +30' },
      ],
    },
    {
      level: 3,
      perks: [
        { type: 'unlockUnit', unitId: 'icl_repairDrone' },
        { type: 'unlockSkill', skillId: 'icl_carpetBombardment' },
      ],
    },
    {
      level: 4,
      perks: [
        { type: 'unlockSkill', skillId: 'icl_armorOvercharge' },
        { type: 'skillTweak', skillId: 'icl_energyBarrier', effectScale: 1.2, label: '에너지 방벽 내구도 +20%' },
      ],
    },
    {
      level: 5,
      perks: [
        { type: 'unlockUnit', unitId: 'icl_railTank' },
        { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      ],
    },
    {
      level: 6,
      perks: [
        { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.12, filter: { tagsAny: ['vehicle', 'mech'] } }, label: '차량/기갑 최대 체력 +12%' },
        { type: 'skillTweak', skillId: 'icl_carpetBombardment', cooldownMul: 0.85, label: '전술 포격 융단 재사용 대기시간 -15%' },
      ],
    },
    {
      level: 7,
      perks: [
        { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { tagsAny: ['siege'] } }, label: '공성 병종 사거리 +10%' },
        { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: { tagsAny: ['vehicle', 'mech'] } }, label: '차량/기갑 생산 비용 -8%' },
      ],
    },
    {
      level: 8,
      perks: [
        { type: 'skillTweak', skillId: 'icl_carpetBombardment', effectScale: 1.25, label: '전술 포격 융단 위력 +25%' },
        { type: 'modifier', modifier: { stat: 'healPerSecond', op: 'mul', value: 0.5, filter: { tagsAny: ['drone'] } }, label: '수리 드론 수리량 +50%' },
      ],
    },
    {
      level: 9,
      perks: [
        { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 대기시간 -10%' },
        { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1 }, label: '모든 아군 장갑 +1' },
      ],
    },
    {
      level: 10,
      perks: [
        { type: 'modifier', modifier: { stat: 'siegeDamage', op: 'mul', value: 0.3, filter: { tagsAny: ['siege'] } }, label: '[극의] 공성 병종 구조물 피해 +30%' },
        { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.15, filter: { tagsAny: ['siege'] } }, label: '[극의] 공성 병종 공격력 +15%' },
        { type: 'skillTweak', skillId: 'icl_energyBarrier', cooldownMul: 0.7, effectScale: 1.3, label: '[극의] 에너지 방벽 재사용 -30%, 내구도 +30%' },
        { type: 'skillTweak', skillId: 'icl_armorOvercharge', effectScale: 1.3, label: '[극의] 기갑 과충전 효과 +30%' },
      ],
    },
  ],
};

export default commander;
