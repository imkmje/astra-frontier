import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 라엘 — 천인 기원 다섯 번째 사령관 (5.102). 칭호 「별지기」. 영웅형이 아닌 일반형.
 * 정체성: 모두가 땅을 내려다볼 때 혼자 하늘을 올려다보던 성소의 별지기. 얼굴 없는 도자기 몸(천인 집안), 머리는 밤하늘이 담긴 둥근 유리구.
 *   느긋하고 다정한 존댓말. "하나, 둘, 셋. 이제 이어집니다."
 *  - 고유 장치 「별자리 잇기」: 9초마다 별 하나(셋까지). 별 셋을 띄우면 삼각형 별자리가 이어진다. 안의 아군은 세지고 적은 타며 느려진다.
 *    작게 그릴수록 세고, 크게 그릴수록 넓지만 약하다. (규칙은 engine/stars.ts)
 *  - 궁극기 「북극성」: 14초 동안 지도 전체가 별자리 안이 되고 별이 쏟아진다.
 * 병력은 별지도를 지키던 이들: 별판 수련사 · 별등 사수 · 천구의.
 */
const IDS = ['rl_acolyte', 'rl_lantern', 'rl_orrery'];
const MINE: UnitFilter = { unitIds: IDS };
const STAR = '#c9d4ff';
const LAMP = '#ffe2a0';

const commander: CommanderDef = {
  id: 'rael',
  name: '라엘',
  title: '별지기',
  origin: '천인',
  description: '“하나, 둘, 셋. 이제 이어집니다.” 모두가 땅을 내려다볼 때 혼자 하늘을 올려다보던 성소의 별지기. 싸움터 위에 별을 띄우고, 별 3개를 이어 별자리를 그립니다. 별자리 안에서는 아군이 강해지고 적은 별빛에 탑니다. 작게 그리면 세고 크게 그리면 넓습니다. 어디에 얼마만 하게 그릴지가 곧 실력입니다.',
  themeColor: STAR,
  order: 52,
  startingSquad: [{ unitId: 'rl_acolyte', count: 3 }, { unitId: 'rl_lantern', count: 2 }],
  ultimate: {
    name: '북극성',
    description: '움직이지 않는 별 하나가 싸움터 한가운데 하늘에 뜹니다. 14초 동안 지도 전체가 별자리 안이 되어 아군은 어디서나 강해지고 적은 어디서나 타며 느려집니다. 그동안 별이 적이 몰린 곳에 0.6초마다 떨어져 주변(90)의 적에게 130 피해를 줍니다(보스 절반). 그려 둔 별자리가 더 세면 그 안은 더 센 쪽을 따릅니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'poleStar', duration: 14, power: 1, interval: 0.6, radius: 90, damage: 130, bossMul: 0.5 },
    fx: { shake: 0.15, flash: true, particles: 'energy', color: STAR },
  },
  mechanic: {
    type: 'stars',
    name: '별자리 잇기',
    description: '별은 9초마다 1개씩 충전되며, 최대 3개까지 쌓입니다. 버튼을 누른 뒤 내 병력 곁(420 안)을 누르면 그 위에 별을 45초 동안 띄웁니다. 별 3개를 띄우면 서로 이어져 삼각형 별자리가 됩니다. 별자리 안의 아군은 공격력 +16%, 받는 피해 -10%, 적은 초당 12 피해를 받고 이동 속도가 15% 느려집니다(보스는 느려지지 않음). 별자리를 작게 그리면 이 효과가 1.6배까지 강해지고, 크게 그리면 0.6배까지 약해집니다. 네 번째 별을 띄우면 가장 오래된 별이 떨어집니다.',
    recharge: 9, maxCharges: 3, maxStars: 3, maxDistance: 420, life: 45,
    attack: 0.16, guard: 0.1, burn: 12, slow: 0.15, fallRadius: 110, fallDamage: 90,
  },
  passive: {
    id: 'rl_fallingStar',
    name: '지는 별',
    description: '별은 그냥 지지 않습니다. 시간이 다하거나 새 별에 밀려난 별은 그 자리에 떨어져 주변(110)의 적에게 90 피해를 줍니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 별자리의 규칙이 바뀐다 (규칙은 engine/stars.ts, id 로 갈라 넣는다)
    { id: 'rl_docFour', name: '넷째 별 교리', unlockLevel: 6,
      description: '지는 별 대신: 별을 4개까지 띄울 수 있습니다. 4개를 이은 별자리는 넓어져도 덜 약해집니다(넓이를 60%로 셈함). 그 대신 지는 별이 떨어지지 않습니다.',
      modifiers: [] },
    { id: 'rl_docRain', name: '유성우 교리', unlockLevel: 10,
      description: '지는 별 대신: 별자리가 이어져 있는 동안 1.6초마다 유성이 별자리 안의 가장 튼튼한 적에게 떨어져 주변(75)에 70 피해를 줍니다(별자리가 작을수록 셈). 그 대신 별자리가 아군을 강하게 하지 않습니다.',
      modifiers: [] },
    { id: 'rl_docFollow', name: '따라오는 별 교리', unlockLevel: 15,
      description: '지는 별 대신: 떠 있는 별들이 모양을 지킨 채 내 병력 한가운데를 천천히 따라옵니다. 그 대신 별자리의 효과가 20% 약합니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'rl_acolyte',
      name: '별판 수련사',
      description: '별자리를 새긴 둥근 돌판을 앞세우고 걷는 수련사. 판으로 막고 판으로 칩니다. 튼튼한 앞줄입니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 310, armor: 3, moveSpeed: 63, attackDamage: 12.3, attackCooldown: 0.85, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: STAR, cleave: { radius: 40, arc: 60 } },
      visual: { hull: 'circle', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'rl_lantern',
      name: '별등 사수',
      description: '별 조각을 담은 등을 긴 장대에 달고 다니는 사수. 등을 휘둘러 별빛 한 줄기를 멀리(250) 쏘아 보냅니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 95, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 155, armor: 0, moveSpeed: 62, attackDamage: 17, attackCooldown: 0.9, attackRange: 250, sightRange: 310 },
      projectile: { style: 'tracer', speed: 700, color: LAMP, trailLength: 14 },
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'rl_orrery',
      name: '천구의',
      description: '성소에서 별의 길을 재던 커다란 기계. 겹겹의 고리가 돌며 가운데 별에서 포격합니다. 별자리 안에서는 고리가 빨라져 공격 속도가 30% 오릅니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 210, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 875, armor: 4, moveSpeed: 45, attackDamage: 40, attackCooldown: 1.4, attackRange: 280, sightRange: 330 },
      projectile: { style: 'shell', speed: 460, color: STAR, splashRadius: 55 },
      starHaste: 0.3,
      visual: { hull: 'diamond', size: 13, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'rl_fall',
      name: '별똥별',
      description: '지정한 곳(반경 120)에 별똥별이 떨어져 160 피해를 줍니다. 별자리 안에 떨어지면 피해가 50% 늘어납니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'skyFall', radius: 120, damage: 160, delay: 0.8, inStar: 0.5 }],
      fx: { shake: 0.05, particles: 'energy', color: STAR },
      glyph: '☄',
    },
    {
      id: 'rl_shower',
      name: '별빛 내리기',
      description: '별자리 안의 아군이 최대 체력의 14%를 회복하고, 안의 적은 3초 동안 이동 속도가 40% 느려집니다. 별자리가 이어지지 않았다면 별마다 주변(140)에 내립니다. 떠 있는 별이 없으면 쓸 수 없습니다.',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'starShower', radius: 140, heal: 0.14, slow: 0.4, duration: 3 }],
      fx: { shake: 0.02, particles: 'energy', color: LAMP },
      glyph: '✧',
    },
    {
      id: 'rl_move',
      name: '별자리 옮기기',
      description: '떠 있는 별들을 모양 그대로 누른 곳으로 옮깁니다. 별마다 12초 더 떠 있습니다. 떠 있는 별이 없으면 쓸 수 없습니다.',
      cooldown: 28,
      etherCost: 15,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'starMove', extend: 12 }],
      fx: { shake: 0.02, particles: 'energy', color: STAR },
      glyph: '△',
    },
  ],
  deputy: {
    passive: {
      id: 'rl_deputyGuide',
      name: '길잡이 별',
      description: '라엘이 길을 짚어 줍니다. 모든 병력의 이동 속도가 4%, 사거리가 3%, 최대 체력이 3% 늘어납니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.04 }, { stat: 'attackRange', op: 'mul', value: 0.03 }, { stat: 'maxHp', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'rl_deputyFall',
      name: '별똥별',
      description: '지정한 곳(반경 110)에 별똥별이 떨어져 130 피해를 줍니다.',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'skyFall', radius: 110, damage: 130, delay: 0.8, inStar: 0 }],
      fx: { shake: 0.05, particles: 'energy', color: STAR },
      glyph: '☄',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_rlChart',
      name: '닦은 별지도',
      description: '라엘의 병력 공격력이 단계마다 6%, 최대 체력이 4% 늘어납니다. (라엘 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '✦',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'rl_acolyte' }, { type: 'unlockUnit', unitId: 'rl_lantern' }, { type: 'unlockSkill', skillId: 'rl_fall' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['rl_acolyte'] } }, label: '별판 수련사 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'rl_orrery' }, { type: 'unlockSkill', skillId: 'rl_shower' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'rl_move' },
      { type: 'skillTweak', skillId: 'rl_fall', cooldownMul: 0.85, label: '별똥별 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['rl_lantern'] } }, label: '별등 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['rl_orrery'] } }, label: '천구의 공격력 +8%' },
      { type: 'skillTweak', skillId: 'rl_shower', cooldownMul: 0.8, label: '별빛 내리기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['rl_orrery'] } }, label: '천구의 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '라엘의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'rl_move', cooldownMul: 0.8, label: '별자리 옮기기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['rl_acolyte'] } }, label: '별판 수련사 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '라엘의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 라엘의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'rl_fall', cooldownMul: 0.75, label: '[극의] 별똥별 재사용 -25%' },
    ] },
  ],
};

export default commander;
