import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 케흐트 — 심층족 다섯째 사령관 (5.38). 칭호 「허물 벗는 자」. 영웅형이 아닌 일반형.
 * 정체성: 땅속에 사는 하나의 정신의 일부. 사람 체형에 사람이 아닌 얼굴. 몇 번이고 허물을 벗어 온 오래된 존재로,
 *   겹겹이 벗은 허물을 망토처럼 두른다. 낮고 느린 말투. "껍질은 버리고 가는 것이다."
 *  - 고유 장치 「탈피」: 30초마다 하나, 둘까지 모아 둔다. 지점을 누르면 반경 300 안 체력 절반 아래 내 병력이 허물을 벗는다
 *    (체력 60%까지 · 4초 이동 +25%). 벗은 자리마다 허물(미끼, 병력 최대 체력 30%, 20초)이 남는다(지도 전체 12개).
 *    둘레 150 의 적은 허물을 먼저 친다(보스 제외). 허물이 깨지면 둘레 100 에 4초 동안 초당 20 독 가루.
 *  - 궁극기 「대탈피」: 내 병력 모두 허물을 벗고 40% 회복, 전선에 허물 10개(상한 무시), 10초 동안 독 가루 피해 2배.
 * 병력은 땅속 정신의 손발: 껍질 갑각병 · 허물 투척수 · 겹껍질 거구.
 */
const IDS = ['kt_crab', 'kt_thrower', 'kt_giant'];
const MINE: UnitFilter = { unitIds: IDS };
const GREEN = '#b8e86a';
const PALE = '#d8d2b0';

const commander: CommanderDef = {
  id: 'kecht',
  name: '케흐트',
  title: '허물 벗는 자',
  origin: '심층',
  description: '“껍질은 버리고 가는 것이다.” 땅속에 사는 하나의 정신의 일부. 사람과 닮은 몸에 사람이 아닌 얼굴을 하고, 그동안 벗어 온 허물을 겹겹이 망토처럼 두르고 다닙니다. 다친 병력이 허물을 벗고 새 몸으로 일어서면, 벗어 놓은 빈 껍질이 적을 끌어들이고, 깨지면 독 가루를 뿜습니다.',
  themeColor: GREEN,
  order: 49,
  startingSquad: [{ unitId: 'kt_crab', count: 4 }, { unitId: 'kt_thrower', count: 1 }],
  ultimate: {
    name: '대탈피',
    description: '땅이 갈라지며 모두가 한꺼번에 낡은 껍질을 버립니다. 내 병력 모두가 체력과 상관없이 허물을 벗고 최대 체력의 40%를 되찾습니다(최대치는 넘지 않음, 4초 동안 이동 +25%). 전선(아군 무리 앞)에는 허물 10개(체력 250, 15초)가 쏟아지고(허물 상한에 들지 않음), 10초 동안 허물이 깨질 때 퍼지는 독 가루 피해가 2배가 됩니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'greatShed', heal: 0.4, husks: 10, huskHp: 250, life: 15, poisonMul: 2, poisonFor: 10 },
    fx: { shake: 0.35, flash: true, particles: 'debris', color: GREEN },
  },
  mechanic: {
    type: 'shed',
    name: '탈피',
    description: '30초마다 하나, 둘까지 모아 둡니다. 버튼을 누른 뒤 지도를 누르면 둘레(300) 안의 체력 절반 아래 내 병력이 허물을 벗습니다. 벗은 병력은 체력이 최대 체력의 60%까지 차오르고(이미 넘으면 그대로) 4초 동안 이동 속도 +25%. 벗은 자리마다 허물(미끼)이 남습니다: 체력은 그 병력 최대 체력의 30%, 20초 동안 서 있고, 지도 전체 12개까지(넘으면 가장 오래된 것부터 사라짐). 둘레(150)의 적은 허물을 먼저 칩니다(보스 제외). 허물이 깨지면 둘레(100)에 독 가루가 퍼져 4초 동안 초당 20 피해를 줍니다.',
    recharge: 30,
    maxCharges: 2,
    radius: 300,
    hpBelow: 0.5,
    healTo: 0.6,
    haste: 0.25,
    hasteFor: 4,
    huskHp: 0.3,
    huskLife: 20,
    maxHusks: 12,
    lure: 150,
    poisonRadius: 100,
    poisonDps: 20,
    poisonFor: 4,
  },
  passive: {
    id: 'kt_newSkin',
    name: '새 살',
    description: '껍질 밑에는 늘 새 살이 돋고 있습니다. 케흐트의 병력은 초당 최대 체력의 0.4%를 스스로 되찾습니다.',
    modifiers: [{ stat: 'regen', op: 'add', value: 0.004, filter: MINE }],
  },
  doctrines: [
    { id: 'kt_docCarapace', name: '갑각 교리', unlockLevel: 6,
      description: '새 살 대신: 껍질 갑각병의 최대 체력이 12% 늘고 장갑이 1 오릅니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.12, filter: { unitIds: ['kt_crab'] } }, { stat: 'armor', op: 'add', value: 1, filter: { unitIds: ['kt_crab'] } }] },
    { id: 'kt_docThrow', name: '투척 교리', unlockLevel: 10,
      description: '새 살 대신: 허물 투척수의 사거리가 10%, 공격 속도가 8% 늘어납니다.',
      modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['kt_thrower'] } }, { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: { unitIds: ['kt_thrower'] } }] },
    { id: 'kt_docLayers', name: '겹껍질 교리', unlockLevel: 15,
      description: '새 살 대신: 겹껍질 거구의 최대 체력이 15% 늘고 장갑이 1 오릅니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.15, filter: { unitIds: ['kt_giant'] } }, { stat: 'armor', op: 'add', value: 1, filter: { unitIds: ['kt_giant'] } }] },
  ],
  units: [
    {
      id: 'kt_crab',
      name: '껍질 갑각병',
      description: '낮고 넓은 등딱지를 진 땅속 생물. 앞발 같은 큰 집게팔로 앞의 적을 찍어 누릅니다. 두꺼운 등딱지 덕에 앞줄을 오래 버팁니다.',
      side: 'player',
      tags: ['bio', 'light'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 3.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 300, armor: 2, moveSpeed: 64, attackDamage: 14, attackCooldown: 0.8, attackRange: 40, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: PALE },
      visual: { hull: 'circle', size: 10, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'kt_thrower',
      name: '허물 투척수',
      description: '가늘고 긴 몸에 벗은 허물 묶음을 지고 다니는 생물. 길게 뻗은 팔로 굳은 껍질 조각을 멀리 던집니다. 6초마다 노리는 적 쪽 앞에 작은 허물(체력 80, 10초)을 던져 적을 붙잡아 둡니다(허물 상한에 듭니다).',
      side: 'player',
      tags: ['bio', 'light'],
      cost: { alloy: 100, ether: 15 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 190, armor: 0, moveSpeed: 62, attackDamage: 17, attackCooldown: 1.1, attackRange: 240, sightRange: 300 },
      projectile: { style: 'shell', speed: 420, color: GREEN, arc: true, trailLength: 8 },
      huskToss: { every: 6, hp: 80, life: 10, dist: 90 },
      visual: { hull: 'triangle', size: 9, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'kt_giant',
      name: '겹껍질 거구',
      description: '수없이 허물을 벗고도 다 버리지 못해 껍질이 여러 겹으로 굳은 큰 생물. 큰 팔로 앞의 적들을 한꺼번에 쓸어 칩니다. 체력이 66%·33% 아래로 처음 떨어질 때마다 껍질 한 겹을 벗고(허물이 남습니다) 최대 체력의 20%를 되찾습니다(각 한 번). 한 번에 셋까지.',
      side: 'player',
      tags: ['bio', 'heavy', 'armored'],
      cost: { alloy: 240, ether: 50 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1500, armor: 3, moveSpeed: 44, attackDamage: 42, attackCooldown: 1.4, attackRange: 60, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: PALE, cleave: { radius: 70, arc: 70 } },
      layerShed: { at: [0.66, 0.33], heal: 0.2 },
      visual: { hull: 'hexagon', size: 17, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'kt_venom',
      name: '독 껍질',
      description: '지금 서 있는 내 허물이 모두 그 자리에서 터집니다. 허물마다 둘레(100)에 독 가루가 퍼져 4초 동안 초당 20 피해를 줍니다.',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'global' },
      effects: [{ kind: 'huskBurst' }],
      fx: { shake: 0.06, particles: 'smoke', color: GREEN },
      glyph: '✺',
    },
    {
      id: 'kt_wall',
      name: '허물 벽',
      description: '누른 곳에 큰 허물 셋(각 체력 300, 15초)을 일렬로 세웁니다. 줄은 가장 가까운 내 병력과 그곳 사이를 가로막는 방향입니다. 허물이니 적을 끌어들이고, 깨지면 독 가루가 퍼집니다(허물 상한에 듭니다).',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'huskWall', count: 3, hp: 300, life: 15, spacing: 70, radius: 110 }],
      fx: { shake: 0.05, particles: 'debris', color: PALE },
      glyph: '▥',
    },
    {
      id: 'kt_harden',
      name: '껍질 굳히기',
      description: '지정한 곳(반지름 250)의 아군 껍질이 단단히 굳습니다. 8초 동안 장갑 +3.',
      cooldown: 22,
      etherCost: 15,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 250 },
      effects: [{ kind: 'buff', radius: 250, duration: 8, modifiers: [{ stat: 'armor', op: 'add', value: 3 }] }],
      fx: { shake: 0.02, particles: 'energy', color: PALE },
      glyph: '⬢',
    },
  ],
  deputy: {
    passive: {
      id: 'kt_deputySkin',
      name: '묵은 껍질',
      description: '케흐트가 껍질을 두껍게 하는 법을 일러 줍니다. 모든 병력 최대 체력 +3%.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'kt_deputyShed',
      name: '허물 벗기기',
      description: '지정한 곳(반지름 200)의 체력 절반 아래 내 병력이 허물을 벗습니다. 체력이 최대 체력의 50%까지 차오르고, 벗은 자리에 허물(미끼)이 남습니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'shedArea', radius: 200, hpBelow: 0.5, healTo: 0.5 }],
      fx: { shake: 0.03, particles: 'debris', color: GREEN },
      glyph: '◌',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ktChitin',
      name: '굳은 각질',
      description: '케흐트의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (케흐트 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '⬡',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'kt_crab' }, { type: 'unlockUnit', unitId: 'kt_thrower' }, { type: 'unlockSkill', skillId: 'kt_venom' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['kt_crab'] } }, label: '껍질 갑각병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'kt_giant' }, { type: 'unlockSkill', skillId: 'kt_wall' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'kt_harden' },
      { type: 'skillTweak', skillId: 'kt_venom', cooldownMul: 0.85, label: '독 껍질 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['kt_thrower'] } }, label: '허물 투척수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['kt_giant'] } }, label: '겹껍질 거구 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'kt_wall', cooldownMul: 0.8, label: '허물 벽 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['kt_giant'] } }, label: '겹껍질 거구 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '케흐트의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'kt_harden', cooldownMul: 0.8, label: '껍질 굳히기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['kt_crab'] } }, label: '껍질 갑각병 공격 속도 +7%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '케흐트의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 케흐트의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'kt_venom', cooldownMul: 0.75, label: '[극의] 독 껍질 재사용 -25%' },
    ] },
  ],
};

export default commander;
