import type { CommanderDef } from '../../engine/types';

const commander: CommanderDef = {
  id: 'ironclad',
  name: '아이언클레드',
  title: '공성 기갑 사령관',
  description:
    '포병 사령관. 보행기갑과 레일건 전차를 제자리에 고정(공성 모드)해 사거리와 화력을 끌어올리고, 포격으로 적의 진격을 멀리서 부숩니다. 대신 고정된 포대는 움직이지 못합니다.',
  themeColor: '#f0a03c',
  order: 2,
  startingSquad: [{ unitId: 'icl_scoutCar', count: 5 }],
  ultimate: {
    name: '전 포열 동시 사격',
    description: '지도 위 공성 보행기갑·레일건 전차가 모두 그 자리에서 공성 모드로 바뀝니다. 그리고 고른 넓은 구역(반경 260)에 10초 동안 포탄 30발이 쏟아져, 한 발마다 주변(70)에 피해 110을 줍니다.',
    targeting: { type: 'point', previewRadius: 260 },
    effects: [
      { kind: 'bombardment', shells: 30, interval: 0.33, spread: 260, shellRadius: 70, damagePerShell: 110 },
    ],
    special: { kind: 'siegeAll' },
    fx: { shake: 0.6, flash: true, particles: 'debris', color: '#f0a03c' },
  },
  mechanic: {
    type: 'siegeMode',
    name: '공성 모드',
    description: '선택한 공성 보행기갑·레일건 전차를 제자리에 고정합니다. 고정하는 데 잠깐 걸리고, 고정된 동안 움직일 수 없지만 사거리와 장갑이 오르고 받는 피해가 25% 줄어듭니다. 공성 보행기갑은 공격력도 오르고, 레일건 전차는 더 빨리 쏩니다. 다시 누르면 고정이 풀립니다. 또 본기지에 포대가 붙어 있어, 본기지 주변(460)에 적이 들어오면 3초마다 포탄 한 발(반경 60, 피해 90)을 자동으로 쏩니다.',
  },
  passive: {
    id: 'icl_siegeDoctrine',
    name: '공성 교리',
    description: '모든 아군의 장갑과 방어막이 15% 증가하고, 공성 병종의 구조물 대상 피해가 25% 증가합니다.',
    modifiers: [
      { stat: 'armor', op: 'mul', value: 0.15 },
      { stat: 'maxShield', op: 'mul', value: 0.15 },
      { stat: 'siegeDamage', op: 'mul', value: 0.25, filter: { tagsAny: ['siege'] } },
    ],
  },
  doctrines: [
    { id: 'ic_docArtillery', name: '관측 사격', unlockLevel: 6,
      description: '공성 교리 대신: 경장갑 정찰차가 반경 300 안의 적을 관측합니다. 공성 모드인 포대는 관측된 적을 사거리보다 140 더 멀리까지 쏩니다. 그 대신 정찰차 공격력 -40%(관측에 매달립니다).',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: -0.4, filter: { unitIds: ['icl_scoutCar'] } }] },
    { id: 'ic_docMobile', name: '급속 전개', unlockLevel: 10,
      description: '공성 교리 대신: 공성 모드를 4배 빨리 펴고 접습니다. 다 펴면 곧바로 쏘고 그 첫 탄은 피해가 2배, 다 접으면 3초 동안 이동 속도가 50% 빨라집니다. 그 대신 공성 모드의 사거리 보너스가 절반입니다.',
      modifiers: [] },
    { id: 'ic_docBastion', name: '탄막 사격', unlockLevel: 15,
      description: '공성 교리 대신: 공성 모드인 포대(공성 보행기갑·레일건 전차)의 포탄이 떨어진 자리에 3초 동안 포연 지대(반경 60)가 남아, 적을 30% 느리게 하고 0.5초마다 6 피해를 줍니다. 그 대신 공성 모드의 공격력 보너스가 없습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'icl_scoutCar',
      name: '경장갑 정찰차',
      description: '빠르고 저렴한 경장갑 차량. 시야가 넓어 전선 정찰과 견제에 적합합니다.',
      side: 'player',
      tags: ['vehicle', 'light'],
      cost: { alloy: 100, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: {
        maxHp: 280, armor: 2, moveSpeed: 90, attackDamage: 16, attackCooldown: 0.5, attackRange: 160, sightRange: 300,
      },
      projectile: { style: 'bullet', speed: 560, color: '#ffd9a0', trailLength: 10, splashRadius: 0 },
      visual: { hull: 'chevron', size: 12, turret: { length: 10, width: 3 }, locomotion: 'wheels' },
    },
    {
      id: 'icl_siegeWalker',
      name: '공성 보행기갑',
      description: '곡사 포를 탑재한 중형 보행 기갑. 범위 피해를 주고 구조물에 강합니다. 공성 모드로 고정하면 사거리가 40%, 공격력이 30%, 장갑이 2 오르고 받는 피해가 25% 줄어듭니다.',
      side: 'player',
      tags: ['mech', 'siege', 'armored'],
      cost: { alloy: 180, ether: 0 },
      buildTime: 10,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: {
        maxHp: 570, armor: 4, moveSpeed: 40, attackDamage: 48, attackCooldown: 2.1, attackRange: 280, targets: ['ground', 'structure'], sightRange: 320,
      },
      projectile: { style: 'shell', speed: 380, color: '#f0a03c', trailLength: 14, splashRadius: 45, arc: true },
      visual: { hull: 'square', size: 16, turret: { length: 18, width: 5 }, locomotion: 'legs' },
      siege: {
        deployTime: 1.5,
        modifiers: [
          { stat: 'attackRange', op: 'mul', value: 0.4 },
          { stat: 'attackDamage', op: 'mul', value: 0.3 },
          { stat: 'armor', op: 'add', value: 2 },
          { stat: 'damageTaken', op: 'mul', value: -0.25 },
        ],
      },
    },
    {
      id: 'icl_repairDrone',
      name: '수리 드론',
      description: '주변 아군 기계 병력을 지속적으로 수리하는 지원 드론. 공격은 하지 않습니다.',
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
      description: '초장거리에서 장갑을 꿰뚫는 레일 탄을 발사하는 중전차. 공성 모드로 고정하면 사거리가 25%, 장갑이 3 오르고, 공격 간격이 20% 짧아지며 받는 피해가 25% 줄어듭니다.',
      side: 'player',
      tags: ['vehicle', 'siege', 'heavy', 'armored'],
      cost: { alloy: 240, ether: 50 },
      buildTime: 14,
      unlockLevel: 5,
      deployMode: 'factory',
      stats: {
        maxHp: 750, armor: 6, maxShield: 150, shieldRegen: 5, moveSpeed: 32, attackDamage: 185, attackCooldown: 4.5, attackRange: 460, targets: ['ground', 'structure'], sightRange: 480,
      },
      projectile: { style: 'rail', speed: 1400, color: '#fff0c4', trailLength: 60, splashRadius: 0 },
      visual: { hull: 'capsule', size: 21, turret: { length: 30, width: 6, barrels: 1 }, locomotion: 'tracks' },
      siege: {
        deployTime: 2,
        modifiers: [
          { stat: 'attackRange', op: 'mul', value: 0.25 },
          { stat: 'attackCooldown', op: 'mul', value: -0.2 },
          { stat: 'armor', op: 'add', value: 3 },
          { stat: 'damageTaken', op: 'mul', value: -0.25 },
        ],
      },
    },
  ],
  skills: [
    {
      id: 'icl_carpetBombardment',
      name: '전술 포격 융단',
      description: '지정 지점 일대에 포탄 10발을 연달아 떨어뜨립니다. 절반은 구역 안의 적을 노리고 떨어집니다. 포탄마다 0.6초 전에 착탄 표시가 뜹니다.',
      cooldown: 70,
      etherCost: 45,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [
        { kind: 'bombardment', shells: 10, interval: 0.25, spread: 160, shellRadius: 50, damagePerShell: 45, aim: true },
      ],
      fx: { shake: 0.5, flash: false, particles: 'smoke', color: '#ff8a3c' },
      glyph: '✹',
    },
    {
      id: 'icl_siegeVolley',
      name: '일제 사격',
      description: '공성 모드로 고정된 아군 포대가 모두 지정 지점에 강화 포탄을 한 발씩 쏩니다 (평소 공격력의 2.5배, 넓은 폭발). 지점이 포대 사거리의 1.5배 안이어야 쏩니다.',
      cooldown: 45,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 80 },
      effects: [{ kind: 'siegeVolley', damageMul: 2.5, splashRadius: 80, rangeMul: 1.5 }],
      fx: { shake: 0.4, particles: 'smoke', color: '#f0a03c' },
      glyph: '⇶',
    },
    {
      id: 'icl_batteryOverheat',
      name: '포열 과열',
      description: '12초 동안 모든 공성 병종의 공격 간격이 35% 짧아지고 공격력이 10% 오릅니다.',
      cooldown: 90,
      etherCost: 40,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [
        {
          kind: 'buff',
          duration: 12,
          modifiers: [
            { stat: 'attackCooldown', op: 'mul', value: -0.35, filter: { tagsAny: ['siege'] } },
            { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { tagsAny: ['siege'] } },
          ],
        },
      ],
      fx: { shake: 0.3, flash: true, particles: 'sparks', color: '#ffc46b' },
      glyph: '♨',
    },
  ],
  deputy: {
    passive: {
      id: 'icl_deputyPlating',
      name: '보강 장갑판',
      description: '모든 아군의 최대 체력이 6% 증가합니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.06 }],
    },
    skill: {
      id: 'icl_emergencyRepair',
      name: '긴급 수리 장',
      description: '전 아군 병력의 체력을 즉시 150 회복시킵니다.',
      cooldown: 60,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'global' },
      effects: [{ kind: 'heal', amount: 150 }],
      fx: { particles: 'energy', color: '#8dffb0' },
      glyph: '✚',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_siegeWarhead',
      name: '공성 탄두',
      description: '공성 병종의 구조물 대상 피해가 단계마다 25% 늘어납니다. (아이언클레드 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 160, ether: 10 }, { alloy: 280, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'siegeDamage', op: 'mul', value: 0.25, filter: { side: 'player', tagsAny: ['siege'] } }],
      glyph: '☄',
    },
  ],
  levels: [
    {
      level: 1,
      perks: [
        { type: 'unlockUnit', unitId: 'icl_scoutCar' },
        { type: 'unlockUnit', unitId: 'icl_siegeWalker' },
        { type: 'unlockSkill', skillId: 'icl_carpetBombardment' },
      ],
    },
    {
      level: 2,
      perks: [
        { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
        { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { tagsAny: ['siege'] } }, label: '공성 병종 최대 체력 +10%' },
      ],
    },
    {
      level: 3,
      perks: [
        { type: 'unlockUnit', unitId: 'icl_repairDrone' },
        { type: 'unlockSkill', skillId: 'icl_siegeVolley' },
      ],
    },
    {
      level: 4,
      perks: [
        { type: 'unlockSkill', skillId: 'icl_batteryOverheat' },
        { type: 'skillTweak', skillId: 'icl_siegeVolley', effectScale: 1.2, label: '일제 사격 위력 +20%' },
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
        { type: 'skillTweak', skillId: 'icl_siegeVolley', cooldownMul: 0.7, label: '[극의] 일제 사격 재사용 -30%' },
        { type: 'skillTweak', skillId: 'icl_batteryOverheat', effectScale: 1.3, label: '[극의] 포열 과열 효과 +30%' },
      ],
    },
  ],
};

export default commander;
