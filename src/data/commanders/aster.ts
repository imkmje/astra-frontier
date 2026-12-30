import type { CommanderDef } from '../../engine/types';

/**
 * 아스테르 — 태양족(항성) 지휘형 사령관 (4.71).
 * 정체성: 궤도에 떠 있는 낡은 함선 「트와일라잇」의 함장. 본인은 하늘에 있고, 땅의 병력은 함선의 힘을 빌려 싸운다.
 * 헬리아(빛의 렌즈)·녹스(그늘)와 달리 빛줄기가 아니라 "무거운 포탄·보급 상자·방어막"으로 돕는다.
 * 고유 장치: 함선 동력이 천천히 차고, 그 동력을 궤도 포격·보급 투하·방어막 가운데 하나에 쓴다.
 */
const COL = '#ff7b54';
const AST = { unitIds: ['ast_spotter', 'ast_warden', 'ast_mortar', 'ast_escort'] };

const commander: CommanderDef = {
  id: 'aster',
  name: '아스테르',
  title: '궤도 함장',
  origin: '항성',
  description: '태양족의 낡은 궤도 함선 「트와일라잇」을 모는 함장. 전장에는 내려오지 않고 하늘에서 함선의 동력을 나눠 씁니다. 포탄을 떨어뜨리고, 보급 상자를 내리고, 방어막을 씌웁니다.',
  themeColor: COL,
  order: 26,
  startingSquad: [{ unitId: 'ast_spotter', count: 3 }, { unitId: 'ast_warden', count: 3 }],
  ultimate: {
    name: '트와일라잇 주포',
    description: '고른 곳(반경 210)에 트와일라잇이 6초 동안 포탄 30발을 퍼붓습니다(한 발 피해 60). 쏟아지는 도중 3초째에 주포가 한 번(피해 300), 6.4초째에 마지막 주포가 한 번(피해 520) 떨어집니다. 주포는 시설에 1.5배이고, 주변의 적을 바깥으로 밀치고 묶습니다(첫 발 0.8초, 마지막 발 1.2초). 떨어질 자리가 미리 표시됩니다.',
    targeting: { type: 'point', previewRadius: 210 },
    effects: [
      // 4.72 더 오래 퍼붓도록: 10발(1.4초) → 30발(6초), 주포는 중간 한 번 + 마지막 한 번
      { kind: 'bombardment', shells: 30, interval: 0.2, spread: 200, shellRadius: 55, damagePerShell: 60 },
      { kind: 'damageArea', radius: 210, damage: 300, delay: 3.0, siegeMultiplier: 1.5 },
      { kind: 'shove', radius: 210, distance: 45, stun: 0.8, delay: 3.0 },
      { kind: 'damageArea', radius: 210, damage: 520, delay: 6.4, siegeMultiplier: 1.5 },
      { kind: 'shove', radius: 210, distance: 70, stun: 1.2, delay: 6.4 },
    ],
    fx: { shake: 0.7, flash: true, particles: 'debris', color: COL },
  },
  mechanic: {
    type: 'orbitalShip',
    name: '트와일라잇 동력',
    description: '하늘의 트와일라잇이 전투 내내 떠 있습니다. 함선 동력(최대 100)이 초당 1.5씩 차고, 내 병력이 적과 맞붙어 있으면 초당 1.5 더 찹니다. 버튼을 누르고 쓸 지원을 고른 뒤 지도를 누릅니다. 궤도 포격(동력 35): 어디든 1.6초 뒤 포탄 7발이 떨어집니다(한 발마다 반경 55, 피해 55). 보급 투하(동력 30): 아군 곁에 상자가 떨어져 주변(150)의 내 병력 체력을 140 회복시키고 자재 40과 에테르 10을 줍니다. 방어막(동력 45): 아군 곁에 10초 동안 방벽 돔(반경 140, 내구 900)을 씌웁니다. 본기지 주변(420)에 적이 들어오면 동력을 쓰지 않고 2.5초마다 포탄 한 발(반경 60, 피해 70)을 자동으로 떨어뜨려 기지를 지킵니다.',
    maxPower: 100,
    rate: 1.5,
    combatRate: 1.5,
    combatRadius: 320,
    barrage: { cost: 35, delay: 1.6, shells: 7, interval: 0.18, spread: 130, shellRadius: 55, damage: 55 },
    supply: { cost: 30, delay: 1.4, radius: 150, heal: 140, alloy: 40, ether: 10, maxDistance: 400 },
    shield: { cost: 45, delay: 0.8, radius: 140, hp: 900, duration: 10, maxDistance: 400 },
  },
  passive: {
    id: 'ast_cover',
    name: '궤도 엄호',
    description: '아스테르의 병력은 받는 피해가 6% 줄어듭니다. 하늘의 함선이 위험을 먼저 알려 줍니다.',
    modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.06, filter: AST }],
  },
  doctrines: [
    // 교리 규칙은 엔진 src/engine/asterDoc.ts (id 로 갈라 넣는다). 셋 다 동력을 저절로 쓰는 곳을 정한다
    { id: 'ast_docGunnery', name: '긴급 차폐 교리', unlockLevel: 6,
      description: '궤도 엄호 대신: 내 병력이 체력 35% 아래로 떨어지면 트와일라잇이 동력 6을 자동으로 써서 그 병력에게 최대 체력 40%만큼 보호막을 6초 동안 씌웁니다. 병력마다 25초에 한 번만 받을 수 있고, 동력이 모자라면 발동하지 않습니다.',
      modifiers: [] },
    { id: 'ast_docHull', name: '전면 포격 교리', unlockLevel: 10,
      description: '궤도 엄호 대신: 내 병력 곁(380)에 적이 있으면 트와일라잇이 2초마다 동력 6을 자동으로 써서, 적이 가장 많이 모인 곳에 포탄 한 발(반경 65, 피해 75)을 떨어뜨립니다. 그 대신 싸우는 동안에는 동력이 거의 모이지 않습니다.',
      modifiers: [] },
    { id: 'ast_docFleet', name: '함선 증원 교리', unlockLevel: 15,
      description: '궤도 엄호 대신: 동력이 가득 차면(100) 트와일라잇이 동력을 모두 써서 싸우는 병력 곁에 방패 기체 2기·관측기 1기·함상 박격포 1기를 내려보냅니다(45초 동안 싸우고 돌아감). 그 대신 싸울 때 동력이 절반만 더 빨리 찹니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'ast_spotter',
      name: '탄착 관측기',
      description: '트와일라잇에 좌표를 보내는 작은 비행 기체. 멀리 보고(시야 340) 가벼운 탄을 쏩니다. 싸게 많이 뽑을 수 있습니다.',
      side: 'player',
      tags: ['drone', 'light'],
      cost: { alloy: 75, ether: 0 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 260, armor: 1, maxShield: 40, shieldRegen: 3, moveSpeed: 74, attackDamage: 12, attackCooldown: 0.8, attackRange: 200, sightRange: 340 },
      projectile: { style: 'bullet', speed: 760, color: COL, trailLength: 10 },
      visual: { hull: 'circle', size: 9, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'ast_warden',
      name: '갑판 방패병',
      description: '함선 갑판을 지키던 방패 기체. 두꺼운 장갑과 보호막으로 앞을 막습니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 135, ether: 0 },
      buildTime: 9,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 920, armor: 4, maxShield: 160, shieldRegen: 6, moveSpeed: 48, attackDamage: 18, attackCooldown: 1, attackRange: 110, sightRange: 240 },
      projectile: { style: 'bullet', speed: 700, color: '#ffb08a', trailLength: 8 },
      visual: { hull: 'hexagon', size: 14, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'ast_mortar',
      name: '함상 박격포',
      description: '함선에서 떼어 온 무거운 포. 포탄이 주변(50)을 함께 때립니다. 가까운 적에는 약합니다.',
      side: 'player',
      tags: ['mech', 'siege'],
      cost: { alloy: 160, ether: 20 },
      buildTime: 11,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 515, armor: 2, maxShield: 70, shieldRegen: 4, moveSpeed: 42, attackDamage: 36, attackCooldown: 2.1, attackRange: 300, sightRange: 320 },
      projectile: { style: 'shell', speed: 480, color: COL, trailLength: 18, splashRadius: 50, arc: true },
      visual: { hull: 'triangle', size: 14, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'ast_escort',
      name: '강하 호위정',
      description: '트와일라잇에서 내려온 작은 호위 함정. 두꺼운 선체에 쌍포를 얹었습니다. 동시에 1기만 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 370, ether: 55 },
      buildTime: 18,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 1,
      stats: { maxHp: 2130, armor: 5, maxShield: 300, shieldRegen: 8, moveSpeed: 34, attackDamage: 43, attackCooldown: 1.6, attackRange: 260, sightRange: 320 },
      projectile: { style: 'shell', speed: 560, color: '#ffc29a', trailLength: 20, splashRadius: 40, volley: 2 },
      visual: { hull: 'hexagon', size: 22, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'ast_salvo',
      name: '함포 일제사',
      description: '지정한 곳에 1.2초 뒤 함포 포탄이 떨어져, 주변(110)에 피해 110을 줍니다.',
      cooldown: 36,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'damageArea', radius: 110, damage: 110, delay: 1.2 }],
      fx: { shake: 0.3, flash: true, particles: 'debris', color: COL },
      glyph: '✦',
    },
    {
      id: 'ast_repair',
      name: '수리 드론 투하',
      description: '지정 구역(180)의 내 병력 체력을 160 회복하고, 8초 동안 받는 피해를 15% 줄입니다.',
      cooldown: 55,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [
        { kind: 'heal', amount: 160, radius: 180 },
        { kind: 'buff', duration: 8, radius: 180, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.15 }] },
      ],
      fx: { shake: 0.1, particles: 'energy', color: '#7dffb0' },
      glyph: '✚',
    },
    {
      id: 'ast_concussion',
      name: '충격 포탄',
      description: '지정한 곳에 0.9초 뒤 무거운 포탄이 떨어져 주변(120)에 피해 90을 주고, 적을 바깥으로 밀쳐 0.8초 묶습니다.',
      cooldown: 70,
      etherCost: 45,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [
        { kind: 'damageArea', radius: 120, damage: 90, delay: 0.9 },
        { kind: 'shove', radius: 120, distance: 90, stun: 0.8, delay: 0.9 },
      ],
      fx: { shake: 0.4, flash: true, particles: 'debris', color: '#ffb08a' },
      glyph: '◎',
    },
  ],
  deputy: {
    passive: {
      id: 'ast_deputyWatch',
      name: '궤도 관측',
      description: '모든 아군의 사거리가 3% 늘고 받는 피해가 3% 줄어듭니다.',
      modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.03 }, { stat: 'damageTaken', op: 'mul', value: -0.03 }],
    },
    skill: {
      id: 'ast_deputySalvo',
      name: '함포 일제사',
      description: '지정한 곳에 1.2초 뒤 포탄이 떨어져, 주변(100)에 피해 85를 줍니다.',
      cooldown: 45,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'damageArea', radius: 100, damage: 85, delay: 1.2 }],
      fx: { shake: 0.25, flash: true, particles: 'debris', color: COL },
      glyph: '✦',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_shipCapacitor',
      name: '트와일라잇 축전기',
      description: '아스테르의 병력 최대 체력이 단계마다 8% 늘어납니다. (아스테르 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.08, filter: AST }],
      glyph: '⬢',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ast_spotter' }, { type: 'unlockUnit', unitId: 'ast_warden' }, { type: 'unlockSkill', skillId: 'ast_salvo' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'ast_mortar' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ast_escort' }, { type: 'unlockSkill', skillId: 'ast_repair' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ast_concussion' },
      { type: 'skillTweak', skillId: 'ast_salvo', effectScale: 1.25, label: '함포 일제사 피해 +25%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['ast_spotter'] } }, label: '탄착 관측기 공격력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['ast_mortar'] } }, label: '함상 박격포 사거리 +10%' },
      { type: 'skillTweak', skillId: 'ast_repair', cooldownMul: 0.8, label: '수리 드론 투하 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ast_escort'] } }, label: '강하 호위정 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: AST }, label: '아스테르의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ast_salvo', cooldownMul: 0.8, label: '함포 일제사 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxShield', op: 'mul', value: 0.1, filter: AST }, label: '아스테르의 병력 최대 보호막 +10%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: AST }, label: '[극의] 아스테르의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'ast_concussion', cooldownMul: 0.75, label: '[극의] 충격 포탄 재사용 -25%' },
    ] },
  ],
};

export default commander;
