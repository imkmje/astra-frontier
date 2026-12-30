import type { CommanderDef } from '../../engine/types';

const commander: CommanderDef = {
  id: 'valkyrie07',
  name: '발키리',
  title: '궤도 강하 사령관',
  description:
    '궤도 위에서 정예 보병을 전장 어디로든 투하하는 기동전 전문가. 강하 직후의 폭발적인 속도와 화력으로 적의 측면과 후방을 무너뜨립니다.',
  themeColor: '#4fd1e8',
  order: 1,
  startingSquad: [{ unitId: 'v07_shockRifleman', count: 6 }],
  ultimate: {
    name: '전 중대 강하',
    description: '고른 곳에 강하 포드 8개가 연달아 떨어져 하나마다 주변(60)에 피해 150을 주고, 곧이어 중장 강하병 4기가 내려와 20초 동안 싸웁니다.',
    targeting: { type: 'point', previewRadius: 150 },
    effects: [
      { kind: 'bombardment', shells: 8, interval: 0.22, spread: 140, shellRadius: 60, damagePerShell: 150 },
      { kind: 'spawnUnits', unitId: 'v07_heavyDropper', count: 4, delay: 2.4, scatter: 100, life: 20 },
    ],
    fx: { shake: 0.5, flash: true, particles: 'debris', color: '#ff9f43' },
  },
  mechanic: {
    type: 'dropBeacon',
    name: '강하 신호기',
    description: '지도에 강하 지점을 찍어 둡니다 (아군 근처 800 안). 그 뒤 생산되는 드랍포드 병종은 기지 대신 신호기에 떨어지고, 착지할 때 주변 적에게 충격 피해 30을 줍니다. 조준하는 동안 [기지로 되돌리기]를 누르면 풀립니다.',
    maxDistance: 800,
    dropDelay: 1.6,
    impactDamage: 30,
    impactRadius: 50,
  },
  passive: {
    id: 'v07_orbitalAssault',
    name: '강하 돌입',
    description: '강하 부대는 투입 후 8초 동안 공격 속도가 33% 빨라지고 이동 속도가 30% 증가합니다.',
    modifiers: [
      { stat: 'attackCooldown', op: 'mul', value: -0.25, filter: { tagsAny: ['dropTroop'] }, durationAfterSpawn: 8 },
      { stat: 'moveSpeed', op: 'mul', value: 0.3, filter: { tagsAny: ['dropTroop'] }, durationAfterSpawn: 8 },
    ],
  },
  doctrines: [
    // 교리 규칙은 엔진 src/engine/valkyrieDoc.ts (id 로 갈라 넣는다)
    { id: 'vk_docOrbital', name: '궤도 회수 교리', unlockLevel: 6,
      description: '강하 돌입 대신: 드랍포드 병종(충격 소총병·궤도 저격수·중장 강하병)이 체력 30% 아래로 떨어질 만큼 맞으면 쓰러지지 않고 궤도로 끌어올려집니다. 10초 뒤 신호기(없으면 기지 앞)에 체력을 다 채워 다시 떨어집니다. 병사마다 50초에 한 번만 발동합니다.',
      modifiers: [] },
    { id: 'vk_docVeteran', name: '일제 강하 교리', unlockLevel: 10,
      description: '강하 돌입 대신: 생산한 드랍포드 병종이 하나씩 내리지 않고 궤도에 모입니다. 4기가 모이거나 첫 병력이 14초 기다리면 신호기(없으면 기지 앞)에 한꺼번에 떨어지고, 함께 떨어진 병력은 12초 동안 공격 속도 43%·이동 속도 30% 빨라집니다.',
      modifiers: [] },
    { id: 'vk_docSpear', name: '직격 강하 교리', unlockLevel: 15,
      description: '강하 돌입 대신: 신호기를 세워 두면, 생산한 드랍포드가 신호기 주변(450)에서 적이 가장 많이 모인 곳 위로 떨어집니다(주변에 적이 없으면 신호기에 내림). 착지할 때 반경 90 안에 피해 110을 주고 0.7초 묶습니다(보스는 피해만). 그 대신 거칠게 내린 병력은 최대 체력의 25%를 잃은 채 싸우기 시작합니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'v07_shockRifleman',
      name: '충격 소총병',
      description: '기본 강하 보병. 저렴하고 빠르게 생산되며 드랍포드로 전장 어디든 투입할 수 있습니다.',
      side: 'player',
      tags: ['infantry', 'dropTroop', 'light'],
      cost: { alloy: 50, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'dropPod',
      stats: {
        maxHp: 210, armor: 3, moveSpeed: 62, attackDamage: 16, attackCooldown: 0.6, attackRange: 140, sightRange: 200,
      },
      projectile: { style: 'bullet', speed: 520, color: '#9be9f5', trailLength: 10, splashRadius: 0 },
      visual: { hull: 'circle', size: 9, locomotion: 'foot' },
    },
    {
      id: 'v07_orbitalSniper',
      name: '궤도 저격수',
      description: '체력이 낮지만 매우 먼 거리에서 강력한 일격을 가하는 저격 보병.',
      side: 'player',
      tags: ['infantry', 'dropTroop', 'light'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 7,
      unlockLevel: 2,
      deployMode: 'dropPod',
      stats: {
        maxHp: 113, armor: 1, moveSpeed: 52, attackDamage: 60, attackCooldown: 2.2, attackRange: 330, sightRange: 380,
      },
      projectile: { style: 'tracer', speed: 1100, color: '#e8fbff', trailLength: 40, splashRadius: 0 },
      visual: { hull: 'diamond', size: 9, turret: { length: 14, width: 2 }, locomotion: 'foot' },
    },
    {
      id: 'v07_jumpAssaulter',
      name: '점프 강습병',
      description: '제트팩으로 빠르게 적진에 파고드는 근접형 강습병. 짧은 사거리의 산탄 화력이 강력합니다.',
      side: 'player',
      tags: ['infantry', 'dropTroop', 'light'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 6,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: {
        maxHp: 250, armor: 3, moveSpeed: 95, attackDamage: 33, attackCooldown: 0.9, attackRange: 70, sightRange: 180,
      },
      projectile: { style: 'bullet', speed: 450, color: '#ffd37a', trailLength: 6, splashRadius: 0 },
      visual: { hull: 'chevron', size: 10, locomotion: 'hover' },
    },
    {
      id: 'v07_heavyDropper',
      name: '중장 강하병',
      description: '중장갑 외골격을 입고 투하되는 정예 보병. 투하 지점에 충격파를 일으키며 전선을 지탱합니다.',
      side: 'player',
      tags: ['infantry', 'dropTroop', 'heavy', 'armored'],
      cost: { alloy: 160, ether: 20 },
      buildTime: 11,
      unlockLevel: 5,
      deployMode: 'dropPod',
      stats: {
        maxHp: 650, armor: 5, maxShield: 120, shieldRegen: 6, moveSpeed: 48, attackDamage: 22, attackCooldown: 0.5, attackRange: 160, sightRange: 220,
      },
      projectile: { style: 'tracer', speed: 600, color: '#4fd1e8', trailLength: 16, splashRadius: 0 },
      visual: { hull: 'hexagon', size: 15, turret: { length: 12, width: 4, barrels: 2 }, locomotion: 'legs' },
    },
  ],
  skills: [
    {
      id: 'v07_podRaid',
      name: '드랍포드 급습',
      description: '지정 지점에 드랍포드를 투하해 착지 충격으로 피해를 입히고 충격 소총병 4기를 전개합니다.',
      cooldown: 60,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [
        { kind: 'damageArea', radius: 90, damage: 80, delay: 1.2, siegeMultiplier: 0.5 },
        { kind: 'spawnUnits', unitId: 'v07_shockRifleman', count: 4, delay: 1.2, scatter: 50 },
      ],
      fx: { shake: 0.5, flash: true, particles: 'debris', color: '#4fd1e8' },
      glyph: '⬇',
    },
    {
      id: 'v07_pulseGrenadeField',
      name: '펄스 수류탄 지대',
      description: '지정 지점에 펄스 지대를 6초간 형성해 범위 내 적에게 지속 피해를 주고 이동을 둔화시킵니다.',
      cooldown: 40,
      etherCost: 20,
      unlockLevel: 2,
      targeting: { type: 'point', maxRange: 700, previewRadius: 110 },
      effects: [
        { kind: 'zone', radius: 110, duration: 6, tickInterval: 0.5, damagePerTick: 12, slow: 0.4 },
      ],
      fx: { shake: 0.15, particles: 'energy', color: '#7be0ff' },
      glyph: '◎',
    },
    {
      id: 'v07_orbitalLaser',
      name: '궤도 레이저 사격',
      description: '지정한 선을 따라 궤도 레이저를 쏘아 4초간 휩쓸며 경로상의 모든 적에게 큰 피해를 줍니다.',
      cooldown: 90,
      etherCost: 70,
      unlockLevel: 4,
      targeting: { type: 'line', length: 520, width: 50 },
      effects: [
        { kind: 'beam', width: 50, length: 520, damagePerSecond: 140, duration: 4, sweep: false },
      ],
      fx: { shake: 0.7, flash: true, particles: 'energy', color: '#bff6ff' },
      glyph: '═',
    },
  ],
  deputy: {
    passive: {
      id: 'v07_deputyDropReflex',
      name: '강하 반사신경',
      description: '모든 아군 병력의 최대 체력이 3%, 이동 속도가 4% 늘어납니다. 강하 부대는 이동 속도가 8% 더 빨라집니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'moveSpeed', op: 'mul', value: 0.04 }, { stat: 'moveSpeed', op: 'mul', value: 0.08, filter: { tagsAny: ['dropTroop'] } }],
    },
    skill: {
      id: 'v07_supplyDrop',
      name: '보급 강하',
      description: '궤도에서 보급 컨테이너를 투하해 즉시 자재 100과 에테르 15를 확보합니다.',
      cooldown: 90,
      etherCost: 0,
      unlockLevel: 1,
      targeting: { type: 'global' },
      effects: [{ kind: 'grantResource', resource: { alloy: 100, ether: 15 } }],
      fx: { particles: 'sparks', color: '#4fd1e8' },
      glyph: '▣',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_dropAcceleration',
      name: '강하 가속',
      description: '강하 병종의 생산 시간이 단계마다 15% 줄어듭니다. (발키리 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 130, ether: 5 }, { alloy: 230, ether: 15 }],
      researchTime: 8,
      modifiersPerRank: [{ stat: 'buildTime', op: 'mul', value: -0.15, filter: { side: 'player', tagsAny: ['dropTroop'] } }],
      glyph: '⇩',
    },
  ],
  levels: [
    {
      level: 1,
      perks: [
        { type: 'unlockUnit', unitId: 'v07_shockRifleman' },
        { type: 'unlockSkill', skillId: 'v07_podRaid' },
      ],
    },
    {
      level: 2,
      perks: [
        { type: 'unlockUnit', unitId: 'v07_orbitalSniper' },
        { type: 'unlockSkill', skillId: 'v07_pulseGrenadeField' },
      ],
    },
    {
      level: 3,
      perks: [
        { type: 'unlockUnit', unitId: 'v07_jumpAssaulter' },
        { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
      ],
    },
    {
      level: 4,
      perks: [
        { type: 'unlockSkill', skillId: 'v07_orbitalLaser' },
        { type: 'skillTweak', skillId: 'v07_pulseGrenadeField', cooldownMul: 0.9, label: '펄스 수류탄 지대 재사용 대기시간 -10%' },
      ],
    },
    {
      level: 5,
      perks: [
        { type: 'unlockUnit', unitId: 'v07_heavyDropper' },
        { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 20 }, label: '시작 에테르 +20' },
      ],
    },
    {
      level: 6,
      perks: [
        { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { tagsAny: ['infantry'] } }, label: '보병 생산 비용 -10%' },
        { type: 'skillTweak', skillId: 'v07_podRaid', cooldownMul: 0.85, label: '드랍포드 급습 재사용 대기시간 -15%' },
      ],
    },
    {
      level: 7,
      perks: [
        { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.15, filter: { tagsAny: ['dropTroop'] } }, label: '강하 부대 최대 체력 +15%' },
        { type: 'modifier', modifier: { stat: 'buildTime', op: 'mul', value: -0.1, filter: { tagsAny: ['infantry'] } }, label: '보병 생산 시간 -10%' },
      ],
    },
    {
      level: 8,
      perks: [
        { type: 'skillTweak', skillId: 'v07_orbitalLaser', effectScale: 1.25, label: '궤도 레이저 사격 위력 +25%' },
        { type: 'modifier', modifier: { stat: 'etherIncome', op: 'add', value: 0.3 }, label: '에테르 수급 +0.3/초' },
      ],
    },
    {
      level: 9,
      perks: [
        { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 대기시간 -10%' },
        { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { tagsAny: ['dropTroop'] } }, label: '강하 부대 공격력 +10%' },
      ],
    },
    {
      level: 10,
      perks: [
        { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.15, filter: { tagsAny: ['dropTroop'] } }, label: '[극의] 강하 부대 공격 속도 +18%' },
        { type: 'skillTweak', skillId: 'v07_podRaid', effectScale: 1.5, label: '[극의] 드랍포드 급습 위력 및 병력 +50%' },
        { type: 'skillTweak', skillId: 'v07_orbitalLaser', cooldownMul: 0.75, label: '[극의] 궤도 레이저 사격 재사용 대기시간 -25%' },
      ],
    },
  ],
};

export default commander;
