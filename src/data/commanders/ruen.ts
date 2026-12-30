import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 루엔 — 공생 기원 사령관 (5.36). 칭호 「정원사」. 영웅형이 아닌 일반형.
 * 정체성: 공생체와 몸을 나눈 40대 남성. 몸 곳곳에 덩굴과 꽃이 자라는 생체 갑피, 호박빛 꽃가루. 차분하고 느린 말투. 「땅은 서두르지 않는다.」
 *  - 고유 장치 「씨앗 심기」: 12초마다 씨앗 하나, 둘까지 모아 둔다. 내 병력 곁의 땅을 누르면 씨앗을 심는다 (동시에 넷까지).
 *    싹(10초, 체력 150, 둘레 160 아군 초당 1.5% 회복) → 덤불(10초, 체력 400, 둘레 180 적 이동 -30% · 초당 10 가시)
 *    → 나무(40초, 체력 900, 2초마다 320 안 적에게 열매 45 (둘레 60), 둘레 160 아군 초당 1% 회복) → 시듦.
 *  - 궁극기 「한철」: 모든 식물이 곧바로 나무가 되고(나무 시간 새로 40초), 12초 동안 지도 전체 꽃가루 폭풍.
 * 병력은 공생체와 몸을 나눈 정원지기들: 가지치기병 · 꽃가루 사수 · 걸어 다니는 고목.
 */
const IDS = ['ru_pruner', 'ru_pollen', 'ru_ancient'];
const MINE: UnitFilter = { unitIds: IDS };
const AMBER = '#f5b83d';
const LEAF = '#8fd468';
const SAP = '#e09a2a';

const commander: CommanderDef = {
  id: 'ruen',
  name: '루엔',
  title: '정원사',
  origin: '공생',
  description: '“땅은 서두르지 않는다.” 공생체와 몸을 나눈 마흔 줄의 정원사. 어깨와 팔을 덮은 생체 갑피 위로 덩굴이 감기고 꽃이 핍니다. 말이 느리고 차분합니다. 싸움터에 씨앗을 심으면 싹이 아군을 회복시키고, 덤불이 적의 발을 붙잡고, 나무가 열매를 던집니다. 가지치기병은 식물 곁에서 더 빨리 치고, 꽃가루 사수는 맞힌 적을 약하게 만들며, 걸어 다니는 고목은 멈춰 서면 뿌리를 내립니다.',
  themeColor: '#8fd468',
  order: 47,
  startingSquad: [{ unitId: 'ru_pruner', count: 4 }, { unitId: 'ru_pollen', count: 1 }],
  ultimate: {
    name: '한철',
    description: '한 해의 여름이 한꺼번에 옵니다. 지도 위 내 식물이 모두 곧바로 나무가 되고 나무 시간이 새로 40초가 됩니다(체력도 가득). 12초 동안 지도 전체에 호박빛 꽃가루 폭풍이 불어, 적은 이동 속도 -25%, 받는 피해 +10%이고 내 병력은 초당 최대 체력의 1%를 회복합니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'fullSeason', duration: 12, treeTime: 40, slow: 0.25, taken: 0.1, heal: 0.01 },
    fx: { shake: 0.15, flash: true, particles: 'energy', color: AMBER },
  },
  mechanic: {
    type: 'garden',
    name: '씨앗 심기',
    description: '씨앗은 12초마다 1개씩 충전되며, 최대 2개까지 쌓입니다. 버튼을 누른 뒤 내 병력 곁(400 안)의 땅을 누르면 그 자리에 씨앗을 심습니다. 식물은 동시에 4그루까지 기를 수 있고, 넘으면 가장 먼저 심은 식물이 시듭니다. 식물은 시간이 지나며 자랍니다. 싹(처음 10초, 체력 150)은 반경 160 안의 아군이 초당 최대 체력의 1.5%를 회복하게 합니다. 덤불(다음 10초, 체력 400)은 반경 180 안의 지상 적을 30% 느리게 하고 초당 10 가시 피해를 줍니다. 나무(그 뒤 40초, 체력 900)는 2초마다 320 안의 적에게 열매를 던져 45 피해(반경 60)를 주고, 반경 160 안의 아군을 초당 최대 체력의 1%씩 회복시킵니다. 나무 시간이 다 되면 시들어 사라집니다. 식물은 적이 부술 수 있지만, 적은 다른 표적이 없을 때에야 식물을 노립니다.',
    recharge: 12,
    maxCharges: 2,
    maxPlants: 4,
    maxDistance: 400,
    sproutTime: 10,
    bushTime: 10,
    treeTime: 40,
    healRadius: 160,
    sproutHeal: 0.015,
    treeHeal: 0.01,
    thornRadius: 180,
    thornSlow: 0.3,
    thornDps: 10,
    fruitEvery: 2,
    fruitRange: 320,
    fruitDamage: 45,
    fruitSplash: 60,
  },
  passive: {
    id: 'ru_slowGround',
    name: '서두르지 않는 걸음',
    description: '땅은 서두르지 않습니다. 루엔의 병력이 제자리에 멈춰 서 있을 때(진형 유지) 받는 피해가 6% 줄어듭니다.',
    modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.06, filter: MINE, whenHolding: true }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 정원을 가꾸는 방식이 바뀐다 (규칙은 engine/ruenDoc.ts, id 로 갈라 넣는다)
    { id: 'ru_docPrune', name: '산울타리', unlockLevel: 6,
      description: '서두르지 않는 걸음 대신: 식물이 나무로 자라지 않고, 싹(10초) 뒤 덤불로 50초를 살고, 덤불 가시가 3배(초당 30)입니다. 서로 300 안에 있는 덤불끼리 가시 울타리로 이어져, 울타리 줄을 지나는 적은 60% 느려지고 초당 40 가시 피해를 받습니다. 열매와 나무 회복은 없습니다. 거름 주기는 덤불의 남은 시간을 늘립니다.',
      modifiers: [] },
    { id: 'ru_docPollen', name: '씨 퍼뜨리기', unlockLevel: 10,
      description: '서두르지 않는 걸음 대신: 식물이 2배 빨리 자라고 그만큼 빨리 시듭니다(싹 5초 · 덤불 5초 · 나무 20초). 나무가 시들 때 씨앗 하나가 싸움이 벌어진 곳(아군 전열 바로 뒤)으로 날아가 자동으로 심깁니다. 정원이 병력을 따라 앞으로 번집니다.',
      modifiers: [] },
    { id: 'ru_docAncient', name: '깨어나는 숲', unlockLevel: 15,
      description: '서두르지 않는 걸음 대신: 걸어 다니는 고목을 생산할 수 없습니다. 그 대신 나무가 시들 때(40초를 다 살거나 새 씨앗에 밀려날 때) 뿌리를 뽑고 걸어 다니는 고목으로 일어나 25초 동안 싸웁니다(동시에 2기까지, 병력 상한에 들지 않고, 쓰러져도 싹을 남기지 않습니다).',
      modifiers: [] },
  ],
  units: [
    {
      id: 'ru_pruner',
      name: '가지치기병',
      description: '키는 작지만 다부진 정원지기. 몸만 한 낫으로 앞의 적을 벱니다. 식물 곁(200)에서는 손에 익은 일이라 공격 속도가 18% 빨라집니다.',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 75, ether: 0 },
      buildTime: 3,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 460, armor: 2, moveSpeed: 68, attackDamage: 28, attackCooldown: 0.8, attackRange: 40, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: LEAF },
      visual: { hull: 'chevron', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'ru_pollen',
      name: '꽃가루 사수',
      description: '등에 꽃봉오리 통을 지고, 관 모양 발사기로 꽃가루 덩이를 쏘는 가늘고 긴 사수. 맞은 적은 5초 동안 꽃가루를 뒤집어써 받는 피해가 8% 늘어납니다(겹치지 않고 시간만 새로).',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 100, ether: 15 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 310, armor: 0, moveSpeed: 66, attackDamage: 37, attackCooldown: 1.0, attackRange: 260, sightRange: 310 },
      projectile: { style: 'bullet', speed: 520, color: AMBER, trailLength: 6, pollen: { duration: 5, taken: 0.08 } },
      visual: { hull: 'triangle', size: 9, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'ru_ancient',
      name: '걸어 다니는 고목',
      description: '오래된 나무가 공생체를 받아들여 일어섰습니다. 사람 키의 두 배에 가까운 나무 거인으로, 굵은 팔로 앞의 적들을 한꺼번에 후려칩니다. 3초 동안 멈춰 있으면 뿌리를 내려 장갑이 3 오르고, 움직이면 풀립니다. 쓰러지면 그 자리에 싹 하나가 돋습니다(식물 상한에 세지 않음). 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['bio', 'heavy', 'armored'],
      cost: { alloy: 240, ether: 50 },
      buildTime: 9,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 2310, armor: 4, moveSpeed: 48, attackDamage: 66, attackCooldown: 1.5, attackRange: 70, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: SAP, cleave: { radius: 80, arc: 70 } },
      rootArmor: { after: 3, armor: 3 },
      deathSprout: true,
      visual: { hull: 'hexagon', size: 16, locomotion: 'foot' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'ru_compost',
      name: '거름 주기',
      description: '누른 곳에서 가장 가까운 내 식물(250 안) 하나가 곧바로 한 단계 자랍니다. 나무라면 남은 시간이 15초 늘어납니다. 곁에 식물이 없으면 쓰이지 않습니다.',
      cooldown: 25,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 80 },
      effects: [{ kind: 'ruFertilize', pick: 250, extend: 15 }],
      fx: { shake: 0.02, particles: 'energy', color: LEAF },
      glyph: '♣',
    },
    {
      id: 'ru_vineNet',
      name: '덩굴 그물',
      description: '누른 곳(반경 200)의 땅에서 덩굴이 솟아 적을 2초 동안 묶습니다(움직이지 못함, 보스 제외).',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'ruSnare', radius: 200, duration: 2 }],
      fx: { shake: 0.05, particles: 'smoke', color: LEAF },
      glyph: '❦',
    },
    {
      id: 'ru_transplant',
      name: '옮겨 심기',
      description: '가장 많이 자란 내 식물 하나(같으면 누른 곳에서 가장 먼 것)를 누른 곳으로 옮겨 심습니다. 단계와 체력은 그대로입니다.',
      cooldown: 20,
      etherCost: 15,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 60, fixed: true },
      effects: [{ kind: 'ruTransplant', radius: 60 }],
      fx: { shake: 0.02, particles: 'smoke', color: AMBER },
      glyph: '⇢',
    },
  ],
  deputy: {
    passive: {
      id: 'ru_deputyShade',
      name: '나무 그늘',
      description: '루엔이 쉬는 법을 일러 줍니다. 모든 병력의 최대 체력이 3% 늘어나고, 초당 최대 체력의 0.3%를 회복합니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'regen', op: 'add', value: 0.003 }],
    },
    skill: {
      id: 'ru_deputySeed',
      name: '씨앗 한 줌',
      description: '누른 곳에 루엔의 씨앗 하나를 심습니다. 싹에서 덤불, 나무로 자라며(10초 · 10초 · 40초) 아군을 회복시키고, 적을 느리게 하고, 열매를 던집니다.',
      cooldown: 35,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'ruSeed', radius: 160 }],
      fx: { shake: 0.02, particles: 'energy', color: LEAF },
      glyph: '❀',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ruBark',
      name: '두꺼운 껍질',
      description: '루엔의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (루엔 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '❧',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ru_pruner' }, { type: 'unlockUnit', unitId: 'ru_pollen' }, { type: 'unlockSkill', skillId: 'ru_compost' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ru_pruner'] } }, label: '가지치기병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ru_ancient' }, { type: 'unlockSkill', skillId: 'ru_vineNet' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ru_transplant' },
      { type: 'skillTweak', skillId: 'ru_compost', cooldownMul: 0.85, label: '거름 주기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['ru_pollen'] } }, label: '꽃가루 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ru_ancient'] } }, label: '걸어 다니는 고목 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'ru_vineNet', cooldownMul: 0.8, label: '덩굴 그물 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ru_ancient'] } }, label: '걸어 다니는 고목 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '루엔의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ru_transplant', cooldownMul: 0.8, label: '옮겨 심기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['ru_pruner'] } }, label: '가지치기병 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '루엔의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 루엔의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'ru_compost', cooldownMul: 0.75, label: '[극의] 거름 주기 재사용 -25%' },
    ] },
  ],
};

export default commander;
