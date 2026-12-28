import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 타마르 — 폭풍 기원의 첫 사령관 (5.190). 칭호 「폭풍 항해사」. 영웅형이 아닌 일반형.
 * 정체성: 천 년 동안 구름 위를 떠돈 폭풍족 배 「열아홉 번째 돛」의 선장. 호탕하고 목소리가 크다. 해라체 반말, 바람과 배에 빗대어 말한다.
 *   "바람이 등을 미는군. 돛 올려라!"
 *  - 고유 장치 「바람 부르기」: 지도를 한 번 누르면 가장 가까운 병력에게서 그쪽으로 바람길이 열린다. (규칙은 engine/storm.ts)
 *  - 패시브 「바람 냄새」: 번개가 옮겨붙을 때마다 바람 부르기가 빨리 찬다.
 *  - 궁극기 「폭풍 전선」: 거대한 폭풍 벽이 전장을 훑고 지나간다.
 * 병력은 뱃사람들: 갈고리 선원 · 작살 사수 · 돛 전차.
 */
const IDS = ['tm_hooker', 'tm_harpooner', 'tm_sailcar'];
const MINE: UnitFilter = { unitIds: IDS };
const VOLT = '#7fd4ff';

const commander: CommanderDef = {
  id: 'tamar',
  name: '타마르',
  title: '폭풍 항해사',
  origin: '폭풍',
  description: '“바람이 등을 미는군. 돛 올려라!” 천 년 동안 구름 위를 떠돈 배 「열아홉 번째 돛」의 선장. 지도를 한 번 누르면 그쪽으로 거센 바람길이 열립니다. 바람을 탄 병력은 빠르게 달리며 전기를 모으고, 맞바람을 맞은 적은 느려집니다.',
  themeColor: '#d08a52',
  order: 64,
  startingSquad: [{ unitId: 'tm_hooker', count: 3 }, { unitId: 'tm_harpooner', count: 2 }],
  ultimate: {
    name: '폭풍 전선',
    description: '폭 520의 거대한 폭풍 벽이 내 병력 쪽에서 나타나 누른 곳을 지나 적 쪽으로 1000을 나아갑니다. 휩쓸린 적은 240 피해를 받고 뒤로 밀려나며 1.5초 동안 멈춥니다(보스는 밀리지 않고 느려지기만 합니다). 폭풍 안의 가장 튼튼한 적에게 0.4초마다 벼락이 떨어져 170 피해를 줍니다. 폭풍이 지나간 자리의 아군은 전기가 가득 차고, 10초 동안 이동 속도가 25%, 공격 속도가 18% 빨라집니다.',
    targeting: { type: 'point', previewRadius: 260 },
    effects: [],
    special: { kind: 'stormFront', reach: 1000, width: 520, speed: 210, damage: 240, push: 90, stun: 1.5, bolt: 170 },
    fx: { shake: 0.12, flash: false, particles: 'sparks', color: VOLT },
  },
  mechanic: {
    type: 'windCall',
    name: '바람 부르기',
    description: '24초마다 쓸 수 있습니다. 버튼을 누른 뒤 지도를 누르면(내 병력이나 거점에서 560 안) 가장 가까운 내 병력에게서 그쪽으로 폭 220, 길이 620의 바람길이 12초 동안 열립니다. 바람길 안의 아군은 이동 속도가 40% 빨라지고 전기가 두 배로 빨리 쌓입니다. 바람길 안의 적은 이동 속도가 35% 느려집니다(보스는 절반만).',
    recharge: 24, maxDistance: 560, length: 620, width: 220, duration: 12, speed: 0.4, slow: 0.35,
  },
  passive: {
    id: 'tm_scent',
    name: '바람 냄새',
    description: '타마르의 병력이 번개를 옮겨붙일 때마다 바람 부르기가 0.4초 빨리 찹니다(1초에 1.2초까지).',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 바람의 규칙이 바뀐다 (규칙은 engine/storm.ts, id 로 갈라 넣는다)
    { id: 'tm_docGale', name: '맞바람 교리', unlockLevel: 6,
      description: '바람 냄새 대신: 바람길 안의 적이 느려질 뿐 아니라 바람이 부는 쪽으로 1초에 34씩 밀려납니다(보스와 시설은 밀리지 않습니다).',
      modifiers: [] },
    { id: 'tm_docCruise', name: '끝없는 순항 교리', unlockLevel: 10,
      description: '바람 냄새 대신: 바람길이 8초 더 이어지고, 바람길 안의 아군은 공격력도 15% 늘어납니다.',
      modifiers: [] },
    { id: 'tm_docEye', name: '폭풍의 눈 교리', unlockLevel: 15,
      description: '바람 냄새 대신: 바람길 대신 누른 곳에 반경 210의 폭풍의 눈이 생깁니다. 안의 아군은 바람을 탄 효과를 그대로 받고 받는 피해가 22% 줄어듭니다. 눈의 가장자리에 닿은 적은 초당 24 피해를 받고 느려집니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'tm_hooker',
      name: '갈고리 선원',
      description: '긴 갈고리 장대를 든 뱃사람. 발이 빠르고, 앞의 적들을 한꺼번에 걸어 후려칩니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 4.6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 520, armor: 3, moveSpeed: 72, attackDamage: 26, attackCooldown: 0.95, attackRange: 42, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: VOLT, cleave: { radius: 42, arc: 80 } },
      visual: { hull: 'circle', size: 9, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'tm_harpooner',
      name: '작살 사수',
      description: '구리 작살총을 멘 사수. 멀리서(225) 작살을 쏘고, 맞은 적은 1.2초 동안 20% 느려집니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 90, ether: 5 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 235, armor: 0, moveSpeed: 68, attackDamage: 33, attackCooldown: 1.15, attackRange: 225, sightRange: 300 },
      projectile: { style: 'tracer', speed: 760, color: VOLT, trailLength: 14, slow: { factor: 0.8, duration: 1.2 } },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'tm_sailcar',
      name: '돛 전차',
      description: '구리 돛을 단 날쌘 전차. 번개 병을 던져 주변(50)을 함께 치고, 곁(170)의 아군 이동 속도를 8% 높입니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['vehicle', 'heavy', 'armored'],
      cost: { alloy: 210, ether: 40 },
      buildTime: 9.5,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1160, armor: 4, moveSpeed: 74, attackDamage: 70, attackCooldown: 1.65, attackRange: 240, sightRange: 330 },
      projectile: { style: 'shell', speed: 470, color: VOLT, splashRadius: 50 },
      aura: { id: 'aura_tmSail', radius: 170, modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.08 }] },
      visual: { hull: 'square', size: 15, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'tm_harpoons',
      name: '작살 세례',
      description: '지정한 곳(반경 130)에 커다란 작살 5개가 차례로 꽂힙니다. 꽂힐 때마다 주변(65)의 적에게 58 피해를 주고 가운데로 끌어당깁니다(보스와 시설은 끌리지 않습니다).',
      cooldown: 19,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 130 },
      effects: [{ kind: 'harpoonRain', radius: 130, damage: 58, count: 5, pull: 70 }],
      fx: { shake: 0.03, particles: 'sparks', color: VOLT },
      glyph: '⚓',
    },
    {
      id: 'tm_sail',
      name: '돛 펴기',
      description: '지정한 곳(반경 180)의 아군이 보호막 60을 얻고, 8초 동안 공격 속도가 18% 빨라집니다. 폭풍족 병력은 전기도 바로 가득 찹니다.',
      cooldown: 22,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'sailUp', radius: 180, shield: 60, duration: 8, haste: 0.15 }],
      fx: { shake: 0, particles: 'sparks', color: '#ffd9a0' },
      glyph: '⛵',
    },
    {
      id: 'tm_twister',
      name: '회오리',
      description: '지정한 곳에 반경 95의 회오리가 일어나 7초 동안 적 쪽으로 천천히 나아갑니다. 닿은 적은 초당 48 피해를 받고 30% 느려집니다. 작은 적은 처음 닿을 때 1.2초 동안 공중에 떠올라 아무것도 하지 못합니다.',
      cooldown: 27,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 95 },
      effects: [{ kind: 'twister', radius: 95, duration: 7, dps: 48, speed: 42, slow: 0.3, lift: 1.2 }],
      fx: { shake: 0.03, particles: 'smoke', color: '#a8c4d8' },
      glyph: '🌀',
    },
  ],
  deputy: {
    passive: {
      id: 'tm_deputyCrew',
      name: '바람 읽는 눈',
      description: '타마르가 바람의 방향을 일러 줍니다. 모든 병력의 이동 속도가 6%, 공격력이 3% 오릅니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'tm_deputyHarpoons',
      name: '작살 세례',
      description: '지정한 곳(반경 120)에 커다란 작살 5개가 차례로 꽂힙니다. 꽂힐 때마다 주변(60)의 적에게 46 피해를 주고 가운데로 끌어당깁니다(보스와 시설은 끌리지 않습니다).',
      cooldown: 32,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'harpoonRain', radius: 120, damage: 46, count: 5, pull: 60 }],
      fx: { shake: 0.03, particles: 'sparks', color: VOLT },
      glyph: '⚓',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_tmCoil',
      name: '굵은 구리줄',
      description: '타마르의 병력 공격력이 랭크마다 5%, 옮겨붙는 번개의 피해가 10%p 늘어납니다. (타마르 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }, { stat: 'static', op: 'add', value: 0.1, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'tm_harpooner' }, { type: 'unlockUnit', unitId: 'tm_hooker' }, { type: 'unlockSkill', skillId: 'tm_harpoons' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['tm_hooker'] } }, label: '갈고리 선원 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'tm_sailcar' }, { type: 'unlockSkill', skillId: 'tm_sail' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'tm_twister' },
      { type: 'skillTweak', skillId: 'tm_harpoons', cooldownMul: 0.85, label: '작살 세례 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['tm_harpooner'] } }, label: '작살 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['tm_sailcar'] } }, label: '돛 전차 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'tm_sail', cooldownMul: 0.8, label: '돛 펴기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['tm_sailcar'] } }, label: '돛 전차 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '타마르의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'tm_twister', cooldownMul: 0.8, label: '회오리 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['tm_harpooner'] } }, label: '작살 사수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '타마르의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 타마르의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'tm_sail', cooldownMul: 0.75, label: '[극의] 돛 펴기 재사용 -25%' },
    ] },
  ],
};

export default commander;
