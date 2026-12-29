import type { CommanderDef } from '../../engine/types';

/**
 * 베스파 — 공생 기원 세 번째 사령관 (4.22).
 * 정체성: 기생. 적을 숙주로 삼는다.
 * 셀린이 "변이해서 오래 버티고", 아르케가 "많이 낳아 자리를 넓힌다"면, 베스파는 "적의 몸을 빼앗아 쓴다".
 * 고유 능력 「기생 흡수」: 베스파의 병력은 깎은 체력의 일부를 자기 몸으로 빨아들인다.
 * 고유 장치 「숙주 장악」: 구역 안 적 몇 기의 몸속에 기생체를 심는다. 숙주는 그 자리에서 쓰러지고,
 *   기생체가 그 몸을 그대로 일으켜 잠시 내 편으로 싸운다. 큰 적(보스·건물·아주 단단한 적)은 장악하지 못한다.
 * 약점: 한 기 한 기가 가볍다. 싸움이 이어져야 흡수로 버틴다.
 */
const VES = { unitIds: ['ves_larva', 'ves_stinger', 'ves_host', 'ves_queen'] };

const commander: CommanderDef = {
  id: 'vespa',
  name: '베스파',
  title: '기생 군락의 여왕',
  origin: '공생',
  description: '숙주를 갈아타며 살아남은 기생 군락과 신경을 이은 지휘관. 적의 몸속에 기생체를 심어 그 몸을 빼앗아 싸우게 하고, 그녀의 병력은 상대의 피로 상처를 메웁니다.',
  themeColor: '#ff6fb5',
  order: 18,
  startingSquad: [{ unitId: 'ves_larva', count: 6 }, { unitId: 'ves_stinger', count: 2 }],
  ultimate: {
    name: '군락 점령',
    description: '고른 곳(반경 260)의 적 가운데 가장 단단한 것부터 3기까지 숙주로 삼아 14초 동안 내 편으로 싸우게 합니다. 숙주 장악과 달리 큰 적(원래 최대 체력 3500까지)도 빼앗습니다. 보스·건물은 빼앗지 못합니다.',
    targeting: { type: 'point', previewRadius: 260 },
    effects: [],
    special: { kind: 'takeover', radius: 260, maxUnits: 3, hpCap: 3500, duration: 14 },
    fx: { shake: 0.35, particles: 'smoke', color: '#ff6fb5' },
  },
  mechanic: {
    type: 'hostTakeover',
    name: '숙주 장악',
    description: '충전이 차면 아군 곁(380 안)의 구역(반경 150)을 고릅니다. 그 안의 적 가운데 가장 단단한 1기를 숙주로 삼습니다: 숙주는 그 자리에서 쓰러지고(처치로 칩니다), 기생체가 같은 몸을 같은 체력 비율로 일으켜 25초 동안 내 편으로 싸웁니다(공격력 +10%). 보스·건물, 원래 최대 체력이 900을 넘는 적은 장악하지 못합니다.',
    radius: 150,
    recharge: 60,
    maxDistance: 380,
    maxUnits: 1,
    hpCap: 900,
    duration: 25,
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1 }],
  },
  passive: {
    id: 'ves_siphon',
    name: '기생 흡수',
    description: '베스파의 병력이 한 대상을 칠 때 깎은 체력의 15%만큼 자기 체력을 채웁니다.',
    modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.15, filter: VES }],
  },
  doctrines: [
    // 기생 흡수 대신. 규칙은 엔진이 doctrineId 로 갈라 처리한다 (src/engine/vespaDoc.ts)
    { id: 'ves_docSwarm', name: '생기 나누기 교리', unlockLevel: 6,
      description: '기생 흡수 대신: 베스파의 병력이 깎은 체력의 18%를 빨아들이되, 자기 대신 곁(220)에서 가장 다친 베스파 병력에게 보냅니다(자기가 가장 다쳤으면 자기). 뒤에서 쏘는 독침 사수가 앞줄을 먹여 살립니다.',
      modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.18, filter: VES }] },
    { id: 'ves_docGorge', name: '숙주 갈아타기 교리', unlockLevel: 10,
      description: '기생 흡수 대신: 기본 흡수(준 피해의 15%)가 없습니다. 그 대신 베스파의 병력이 쓰러지면 기생체가 곁(150)의 가장 단단한 작은 적(원래 최대 체력 700 이하, 보스·건물 제외)으로 옮아가 12초 동안 그 몸을 빼앗아 싸웁니다. 이렇게 빼앗은 숙주는 동시에 6기까지 둘 수 있습니다. 깊이 파고드세요.',
      modifiers: [] },
    { id: 'ves_docHive', name: '길들인 숙주 교리', unlockLevel: 15,
      description: '기생 흡수 대신: 기본 흡수(준 피해의 15%)가 없습니다. 그 대신 숙주 장악·군락 점령으로 빼앗은 숙주가 시간이 다해도 풀리지 않고 쓰러질 때까지 내 편으로 싸웁니다(한 번에 4기까지, 넘으면 가장 오래된 숙주가 풀립니다). 숙주 장악 충전은 1.5배 오래 걸립니다. 단단한 적을 골라 길들이세요.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'ves_larva',
      name: '기생 유충',
      description: '몸보다 턱이 먼저 자란 작은 기생체. 싸고 빠르며, 가까이 달라붙어 물어뜯습니다.',
      side: 'player',
      tags: ['bio', 'light'],
      cost: { alloy: 45, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 185, armor: 0, moveSpeed: 84, attackDamage: 14, attackCooldown: 0.55, attackRange: 110, sightRange: 220 },
      projectile: { style: 'bullet', speed: 700, color: '#ff6fb5', trailLength: 6, splashRadius: 0 },
      visual: { hull: 'chevron', size: 8, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'ves_stinger',
      name: '독침 사수',
      description: '가슴 아래로 창처럼 뻗은 독침을 멀리 쏘는 기생체. 뒤에서 한 대상을 꾸준히 찌릅니다.',
      side: 'player',
      tags: ['bio', 'light'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 290, armor: 1, moveSpeed: 66, attackDamage: 29, attackCooldown: 1.1, attackRange: 230, sightRange: 260 },
      projectile: { style: 'tracer', speed: 760, color: '#ff8fc8', trailLength: 16, splashRadius: 0, armorPierce: 1 },
      visual: { hull: 'diamond', size: 10, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'ves_host',
      name: '숙주 거수',
      description: '양 옆구리 주머니에 유충 떼를 품은 커다란 숙주. 앞에서 버티다 쓰러지면 주머니가 터지며 기생 유충 3마리가 쏟아집니다.',
      side: 'player',
      tags: ['bio', 'heavy'],
      cost: { alloy: 170, ether: 15 },
      buildTime: 11,
      unlockLevel: 2,
      deployMode: 'factory',
      deathSpawn: { unitId: 'ves_larva', count: 3 },
      stats: { maxHp: 1510, armor: 3, moveSpeed: 54, attackDamage: 37, attackCooldown: 1.2, attackRange: 120, sightRange: 240 },
      projectile: { style: 'grenade', speed: 520, color: '#ff6fb5', trailLength: 8, splashRadius: 40 },
      visual: { hull: 'hexagon', size: 17, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'ves_queen',
      name: '기생 여왕',
      description: '군락의 신경이 모이는 거대한 여왕 개체. 멀리서 산성 침을 뱉고, 곁(180)의 베스파 병력은 흡수가 10% 더 강해집니다. 동시에 1기만 둘 수 있습니다.',
      side: 'player',
      tags: ['bio', 'heavy', 'armored'],
      cost: { alloy: 300, ether: 60 },
      buildTime: 18,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 1,
      aura: { id: 'ves_queenAura', radius: 180, modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.1, filter: VES }] },
      stats: { maxHp: 2670, armor: 4, moveSpeed: 48, attackDamage: 63, attackCooldown: 1.6, attackRange: 270, sightRange: 320 },
      projectile: { style: 'grenade', speed: 560, color: '#ff6fb5', trailLength: 12, splashRadius: 55 },
      visual: { hull: 'hexagon', size: 22, locomotion: 'legs' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'ves_sporeBurst',
      name: '산란 포자',
      description: '지정한 곳에 기생 포자가 터져 주변(120)에 피해 50, 그 자리에 6초 동안 초당 14의 피해를 주는 포자 구름이 남습니다.',
      cooldown: 28,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [
        { kind: 'damageArea', radius: 120, damage: 50, delay: 0.3 },
        { kind: 'zone', radius: 120, duration: 6, tickInterval: 1, damagePerTick: 14 },
      ],
      fx: { shake: 0.15, particles: 'smoke', color: '#ff6fb5' },
      glyph: '✺',
    },
    {
      id: 'ves_feast',
      name: '포식 광란',
      description: '지정 구역(180) 안의 내 병력이 8초 동안 흡수가 25% 늘고 공격 속도가 18% 빨라집니다.',
      cooldown: 45,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'buff', duration: 8, radius: 180, modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.25 }, { stat: 'attackCooldown', op: 'mul', value: -0.15 }] }],
      fx: { shake: 0.05, particles: 'energy', color: '#ff6fb5' },
      glyph: '♨',
    },
    {
      id: 'ves_broodRain',
      name: '유충 투하',
      description: '지정한 곳에 알주머니를 떨어뜨립니다. 주변(100)에 피해 60, 터진 자리에서 기생 유충 6마리가 나옵니다.',
      cooldown: 70,
      etherCost: 45,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [
        { kind: 'damageArea', radius: 100, damage: 60, delay: 0.4 },
        { kind: 'spawnUnits', unitId: 'ves_larva', count: 6, delay: 0.5, scatter: 70 },
      ],
      fx: { shake: 0.2, particles: 'smoke', color: '#ff6fb5' },
      glyph: '⁂',
    },
  ],
  deputy: {
    passive: {
      id: 'ves_deputySiphon',
      name: '기생 체액',
      description: '모든 아군 병력의 최대 체력이 4% 늘어나고, 한 대상을 칠 때 깎은 체력의 8%만큼 자기 체력을 채웁니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.04 }, { stat: 'lifesteal', op: 'add', value: 0.08 }],
    },
    skill: {
      id: 'ves_deputySpore',
      name: '산란 포자',
      description: '지정한 곳에 기생 포자가 터져 주변(100)에 피해 40, 그 자리에 5초 동안 초당 10의 피해를 주는 포자 구름이 남습니다.',
      cooldown: 38,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [
        { kind: 'damageArea', radius: 100, damage: 40, delay: 0.3 },
        { kind: 'zone', radius: 100, duration: 5, tickInterval: 1, damagePerTick: 10 },
      ],
      fx: { shake: 0.15, particles: 'smoke', color: '#ff6fb5' },
      glyph: '✺',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_parasiteVigor',
      name: '숙주 체액 농축',
      description: '베스파의 병력 공격력이 랭크마다 8% 늘어납니다. (베스파 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.08, filter: VES }],
      glyph: '♨',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ves_larva' }, { type: 'unlockUnit', unitId: 'ves_stinger' }, { type: 'unlockSkill', skillId: 'ves_sporeBurst' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'ves_host' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ves_queen' }, { type: 'unlockSkill', skillId: 'ves_feast' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ves_broodRain' },
      { type: 'skillTweak', skillId: 'ves_sporeBurst', effectScale: 1.25, label: '산란 포자 피해 +25%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ves_larva'] } }, label: '기생 유충 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['ves_stinger'] } }, label: '독침 사수 사거리 +10%' },
      { type: 'skillTweak', skillId: 'ves_feast', cooldownMul: 0.8, label: '포식 광란 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ves_queen'] } }, label: '기생 여왕 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: VES }, label: '베스파의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ves_sporeBurst', cooldownMul: 0.8, label: '산란 포자 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['ves_host'] } }, label: '숙주 거수 체력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: VES }, label: '베스파의 병력 최대 체력 +10%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: VES }, label: '[극의] 베스파의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'ves_broodRain', cooldownMul: 0.75, label: '[극의] 유충 투하 재사용 -25%' },
    ] },
  ],
};

export default commander;
