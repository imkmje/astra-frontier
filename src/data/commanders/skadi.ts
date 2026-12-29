import type { CommanderDef } from '../../engine/types';

/**
 * 스카디 — 서리족 두 번째 사령관 (4.9).
 * 정체성: 설원의 사냥꾼. 보레아가 "묶어 두고 버티는" 방어형이라면, 스카디는 "얼려서 빨리 사냥하는" 공격형.
 * 고유 능력 「파쇄」: 느려졌거나 얼어붙은 적을 칠 때 피해가 커진다 → 서리족 냉기와 맞물린다.
 * 고유 장치 「빙판 사냥터」: 얼음판 위의 내 병력은 빨라지고, 적은 미끄러져 느려진다.
 * 약점: 몸이 가볍다. 정면으로 오래 버티지 못한다.
 */
const SKA = { unitIds: ['ska_hunter', 'ska_sled', 'ska_lance', 'ska_wolf'] };

const commander: CommanderDef = {
  id: 'skadi',
  name: '스카디',
  title: '설원의 사냥꾼',
  origin: '서리',
  description: '눈보라 속에서 자란 서리족 사냥꾼. 얼음판을 깔아 병력을 미끄러지듯 달리게 하고, 발이 얼어붙은 적부터 깨뜨려 사냥합니다.',
  themeColor: '#e6f6ff',
  order: 17,
  startingSquad: [{ unitId: 'ska_hunter', count: 5 }, { unitId: 'ska_sled', count: 1 }],
  ultimate: {
    name: '대사냥',
    description: '25초 동안 지도 전체가 얼음판이 됩니다(빙판 사냥터 규칙과 같음: 내 병력은 빨라지고 적은 미끄러져 느려짐). 그동안 스카디의 병력이 느려진 적을 칠 때 피해가 100% 더 커집니다.',
    targeting: { type: 'global' },
    effects: [
      { kind: 'buff', duration: 25, modifiers: [{ stat: 'shatter', op: 'add', value: 1.0, filter: SKA }] },
    ],
    special: { kind: 'hunt', duration: 25 },
    fx: { shake: 0.3, particles: 'energy', color: '#e6f6ff' },
  },
  mechanic: {
    type: 'iceHunt',
    name: '빙판 사냥터',
    description: '충전이 차면 아군 곁(380 안)에 반경 220의 얼음판을 9초 동안 깝니다. 얼음판 위의 내 병력은 이동 속도가 35%, 공격 속도가 25% 빨라집니다. 위에 선 적은 미끄러져 이동 속도가 35% 떨어집니다(느려진 적으로 치므로 파쇄가 적용됩니다). 끝나야 다시 충전됩니다.',
    radius: 220,
    recharge: 22,
    duration: 9,
    maxDistance: 380,
    slow: 0.65,
    allyModifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.35 }, { stat: 'attackCooldown', op: 'mul', value: -0.2 }],
  },
  passive: {
    id: 'ska_shatter',
    name: '파쇄',
    description: '스카디의 병력이 느려졌거나 얼어붙은 적을 칠 때 피해가 30% 커집니다(한 대상을 노리는 공격만).',
    modifiers: [{ stat: 'shatter', op: 'add', value: 0.3, filter: SKA }],
  },
  doctrines: [
    // 파쇄가 꺼지고(썰매 길만 절반 남는다) 엔진이 빙판 사냥터 규칙을 바꾼다 (src/engine/skadiDoc.ts)
    { id: 'ska_docPack', name: '덫 사냥 교리', unlockLevel: 6,
      description: '파쇄 대신: 빙판 사냥터가 덫이 됩니다. 얼음판이 9초 → 14초 남고(깔려 있는 동안에도 충전), 얼음판을 처음 밟은 적은 2초 동안 발이 얼어붙습니다(보스는 0.6초, 얼음판 하나에 한 번). 그 대신 얼음판 위 내 병력은 빨라지지 않습니다(공격 속도 +25%만). 느려진 적을 칠 때 커지는 피해는 30%에서 15%로 줄어듭니다. 적이 올 길목에 미리 까세요.',
      modifiers: [{ stat: 'shatter', op: 'add', value: 0.15, filter: SKA }] },
    { id: 'ska_docSplinter', name: '몰이 사냥 교리', unlockLevel: 10,
      description: '파쇄 대신: 스카디의 병력이 적을 쓰러뜨리면 그 곁(220)의 스카디 병력이 4초 동안 이동 속도가 25%, 공격 속도가 25% 빨라집니다. 빙판 사냥터 충전도 1.2초씩 앞당겨집니다. 그 대신 느려진 적을 칠 때 커지는 피해가 30%에서 15%로 줄어듭니다. 쉬지 않고 몰아 사냥하세요.',
      modifiers: [{ stat: 'shatter', op: 'add', value: 0.15, filter: SKA }] },
    { id: 'ska_docHowl', name: '썰매 길 교리', unlockLevel: 15,
      description: '파쇄 대신: 빙판 질주차가 달린 자리에 얼음 길(반경 60)이 9초 동안 남습니다. 얼음 길도 빙판 사냥터와 같아서 내 병력은 빨라지고 적은 미끄러져 느려집니다. 그 대신 빙판 사냥터 충전이 22초 → 26초로 느려지고, 느려진 적을 칠 때 커지는 피해가 30%에서 15%로 줄어듭니다. 질주차를 앞세워 길을 내세요.',
      modifiers: [{ stat: 'shatter', op: 'add', value: 0.15, filter: SKA }] },
  ],
  units: [
    {
      id: 'ska_hunter',
      name: '설원 추적자',
      description: '하얀 위장복을 입은 빠른 사냥꾼 보병. 맞은 적을 다른 서리족보다 조금 더 느리게 하고, 느려진 적을 쫓아가 깨뜨립니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 230, armor: 1, moveSpeed: 76, attackDamage: 18, attackCooldown: 0.7, attackRange: 160, sightRange: 230, chill: 0.05 },
      projectile: { style: 'tracer', speed: 760, color: '#e6f6ff', trailLength: 14, splashRadius: 0 },
      visual: { hull: 'chevron', size: 9, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'ska_sled',
      name: '빙판 질주차',
      description: '얼음 위를 미끄러지는 날렵한 썰매 차량. 앞에서 공격을 받아 내며 쌍열 기관포를 퍼붓고, 맞은 적을 다른 서리족보다 더 느리게 합니다.',
      side: 'player',
      tags: ['vehicle', 'light'],
      cost: { alloy: 95, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 900, armor: 4, moveSpeed: 92, attackDamage: 13, attackCooldown: 0.35, attackRange: 170, sightRange: 260, chill: 0.1 },
      projectile: { style: 'bullet', speed: 820, color: '#dff4ff', trailLength: 8, splashRadius: 0 },
      visual: { hull: 'chevron', size: 12, turret: { length: 12, width: 3, barrels: 2 }, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'ska_lance',
      name: '빙창 저격포',
      description: '얼음 창을 레일로 쏘아 멀리 있는 한 대상을 꿰뚫습니다. 얼어붙은 적에게는 치명적입니다.',
      side: 'player',
      tags: ['vehicle', 'siege'],
      cost: { alloy: 135, ether: 20 },
      buildTime: 11,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 540, armor: 2, moveSpeed: 50, attackDamage: 83, attackCooldown: 2.4, attackRange: 340, sightRange: 360 },
      projectile: { style: 'rail', speed: 1600, color: '#e6f6ff', trailLength: 40, splashRadius: 0, armorPierce: 3 },
      visual: { hull: 'diamond', size: 13, turret: { length: 20, width: 3 }, locomotion: 'tracks' },
      role: 'back',
    },
    {
      id: 'ska_wolf',
      name: '서리늑대 기갑',
      description: '늑대처럼 낮게 웅크려 달리는 사냥용 보행 기갑. 빠르고, 가까운 적을 쌍발 얼음포로 물어뜯습니다. 동시에 1기만 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 280, ether: 50 },
      buildTime: 16,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 1,
      stats: { maxHp: 2400, armor: 5, moveSpeed: 66, attackDamage: 49, attackCooldown: 0.9, attackRange: 150, sightRange: 260 },
      projectile: { style: 'shell', speed: 700, color: '#e6f6ff', trailLength: 12, splashRadius: 0 },
      visual: { hull: 'hexagon', size: 20, turret: { length: 14, width: 5, barrels: 2 }, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'ska_frostVolley',
      name: '결빙탄 일제 사격',
      description: '지정한 곳에 얼음탄이 쏟아져 주변(110)에 피해 60, 맞은 적은 4초 동안 50% 느려집니다(파쇄가 적용됩니다).',
      cooldown: 30,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [
        { kind: 'damageArea', radius: 110, damage: 60, delay: 0.3 },
        { kind: 'zone', radius: 110, duration: 4, tickInterval: 1, damagePerTick: 0, slow: 0.5 },
      ],
      fx: { shake: 0.2, particles: 'sparks', color: '#e6f6ff' },
      glyph: '❄',
    },
    {
      id: 'ska_chase',
      name: '추격 명령',
      description: '지정 구역(180) 안의 내 병력이 8초 동안 이동 속도가 30% 빨라지고 공격력이 15% 늘어납니다.',
      cooldown: 45,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'buff', duration: 8, radius: 180, modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.3 }, { stat: 'attackDamage', op: 'mul', value: 0.15 }] }],
      fx: { shake: 0.05, particles: 'energy', color: '#e6f6ff' },
      glyph: '➶',
    },
    {
      id: 'ska_shardStorm',
      name: '얼음 파편 폭풍',
      description: '지정 방향으로 날카로운 얼음 파편이 쓸고 지나갑니다. 길이 420 · 폭 60의 띠 안 적에게 초당 피해 110을 2초 동안.',
      cooldown: 70,
      etherCost: 45,
      unlockLevel: 4,
      targeting: { type: 'line', length: 420, width: 60 },
      effects: [{ kind: 'beam', width: 60, length: 420, damagePerSecond: 110, duration: 2 }],
      fx: { shake: 0.25, particles: 'sparks', color: '#e6f6ff' },
      glyph: '⟿',
    },
  ],
  deputy: {
    passive: {
      id: 'ska_deputyHunt',
      name: '사냥 본능',
      description: '모든 아군 병력의 공격이 맞힌 적을 2초 동안 3% 느리게 하고, 느려진 적을 칠 때 피해가 12% 커집니다. 최대 체력도 2% 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.02 }, { stat: 'chill', op: 'add', value: 0.03 }, { stat: 'shatter', op: 'add', value: 0.12 }],
    },
    skill: {
      id: 'ska_deputyVolley',
      name: '결빙탄 일제 사격',
      description: '지정한 곳에 얼음탄이 쏟아져 주변(100)에 피해 50, 맞은 적은 4초 동안 50% 느려집니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [
        { kind: 'damageArea', radius: 100, damage: 50, delay: 0.3 },
        { kind: 'zone', radius: 100, duration: 4, tickInterval: 1, damagePerTick: 0, slow: 0.5 },
      ],
      fx: { shake: 0.2, particles: 'sparks', color: '#e6f6ff' },
      glyph: '❄',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_huntersEdge',
      name: '사냥꾼의 날',
      description: '스카디의 병력 공격력이 랭크마다 8% 늘어납니다. (스카디 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.08, filter: SKA }],
      glyph: '➶',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ska_hunter' }, { type: 'unlockUnit', unitId: 'ska_sled' }, { type: 'unlockSkill', skillId: 'ska_frostVolley' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'ska_lance' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ska_wolf' }, { type: 'unlockSkill', skillId: 'ska_chase' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ska_shardStorm' },
      { type: 'skillTweak', skillId: 'ska_frostVolley', effectScale: 1.25, label: '결빙탄 일제 사격 피해 +25%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ska_hunter'] } }, label: '설원 추적자 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['ska_lance'] } }, label: '빙창 저격포 사거리 +10%' },
      { type: 'skillTweak', skillId: 'ska_chase', cooldownMul: 0.8, label: '추격 명령 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ska_wolf'] } }, label: '서리늑대 기갑 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: SKA }, label: '스카디의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ska_frostVolley', cooldownMul: 0.8, label: '결빙탄 일제 사격 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.05 }, label: '모든 아군 이동 속도 +5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: SKA }, label: '스카디의 병력 최대 체력 +10%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: SKA }, label: '[극의] 스카디의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'ska_shardStorm', cooldownMul: 0.75, label: '[극의] 얼음 파편 폭풍 재사용 -25%' },
    ] },
  ],
};

export default commander;
