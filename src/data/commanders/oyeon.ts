import type { CommanderDef } from '../../engine/types';

/**
 * 오연 — 잔향(망령) 기원 다섯 번째 사령관 (5.13). 칭호 「종지기」.
 * 정체성: 아귀에게 삼켜진 마을의 늙은 종지기. 죽어서도 장례 종을 놓지 못한 넋이다.
 * 리엔·에코·카론이 죽은 이를 부린다면, 오연은 산 것을 겁준다: 종소리를 들은 적은 공격을 멈추고 달아나고(공포),
 * 공포가 풀린 뒤에도 한동안 더 아프게 맞는다(겁먹음). 병력을 한꺼번에 몰고 다녀도 종만 누르면 된다.
 */
const IDS = ['oy_keener', 'oy_chain', 'oy_bearer'];
const OY = { unitIds: IDS };

const commander: CommanderDef = {
  id: 'oyeon',
  name: '오연',
  title: '종지기',
  origin: '잔향',
  description: '무언가에게 통째로 삼켜진 산골 마을의 늙은 종지기. 죽어서도 장례 종을 놓지 못했습니다. 그 종이 울리면 산 것들은 까닭 모를 두려움에 등을 돌려 달아납니다.',
  themeColor: '#8fa6e8',
  order: 34,
  startingSquad: [{ unitId: 'oy_keener', count: 5 }, { unitId: 'oy_chain', count: 1 }],
  ultimate: {
    name: '백 번의 종소리',
    description: '온 전장에 종소리가 백 번 울립니다. 지도 위 모든 적이 3초 동안 공포에 질려 가장 가까운 내 병력에게서 달아나고(보스·경로를 따라가는 적은 2초 동안 느려지고 겁먹음), 그 뒤 8초 동안 받는 피해가 25% 늘어납니다.',
    targeting: { type: 'global' },
    effects: [{ kind: 'fear', radius: 9999, global: true, seconds: 3, bossSlow: 2, after: { duration: 8, damageTaken: 0.25 } }],
    fx: { shake: 0.4, flash: true, particles: 'smoke', color: '#c8b27a' },
  },
  mechanic: {
    type: 'wailingBell',
    name: '흐느끼는 종',
    description: '충전(24초)이 차면 아군 곁(600 안)에 장례 종을 세웁니다(최대 2개, 넘으면 가장 오래된 종이 무너짐). 세운 종을 지도에서 누르면(또는 충전 중에 장치 단추를 누르면) 종이 울려 주변(160)의 적이 2.5초 동안 공포에 질려 공격을 멈추고 종에게서 달아납니다. 보스와 경로를 따라가는 적은 달아나지 않는 대신 느려지고 곧바로 겁먹습니다. 공포가 풀린 적은 10초 동안 겁먹어 받는 피해가 15% 늘어납니다. 종마다 18초 쉬며, 종(체력 600)은 적에게 부서질 수 있습니다.',
    bellId: 'oy_bell',
    recharge: 24,
    maxDistance: 600,
    maxBells: 2,
    radius: 160,
    fear: 2.5,
    ringCooldown: 18,
  },
  passive: {
    id: 'oy_dirge',
    name: '종지기의 곡',
    description: '오연의 병력은 공포에 질렸거나 겁먹은 적에게 피해를 25% 더 줍니다.',
    modifiers: [{ stat: 'dread', op: 'add', value: 0.25, filter: OY }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 흐느끼는 종이 하는 일이 바뀐다 (규칙은 engine/oyeonDoc.ts, id 로 갈라 넣는다)
    { id: 'oy_docVigil', name: '파수 종 교리', unlockLevel: 6,
      description: '종지기의 곡 대신: 종이 주변에 적이 들어오면 누르지 않아도 자동으로 울립니다. 종을 4개까지 세울 수 있고 종 체력이 두 배입니다. 그 대신 공포가 2.5초에서 2초로 짧고, 종마다 12초 쉽니다. 길목마다 종을 세워 지키세요.',
      modifiers: [] },
    { id: 'oy_docShroud', name: '얼어붙는 종 교리', unlockLevel: 10,
      description: '종지기의 곡 대신: 종소리를 들은 적이 달아나지 않고 2초 동안 그 자리에 얼어붙어 움직이지도 쏘지도 못하며, 곧바로 겁먹습니다(받는 피해 +15%, 12초). 보스와 경로를 따라가는 적은 그대로 느려지고 겁먹습니다. 적을 흩지 말고 붙잡아 두들기세요.',
      modifiers: [] },
    { id: 'oy_docKnell', name: '상여 행렬 교리', unlockLevel: 15,
      description: '종지기의 곡 대신: 종을 1개만 세울 수 있지만, 세운 종(체력 두 배)이 오연의 병력 무리를 따라 걸어갑니다. 종 곁(200 안)의 오연 병력은 받는 피해가 15% 줄고, 종소리가 반경 160 안에서 200까지 닿으며 종이 18초가 아니라 14초 쉽니다. 종을 앞세워 함께 밀고 나가세요.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'oy_keener',
      name: '곡하는 그림자',
      description: '상여 뒤를 따르던 곡꾼의 넋. 서러운 곡소리를 쏘아 보내고, 맞은 적은 3초 동안 공격력이 15% 줄어듭니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 320, armor: 2, moveSpeed: 62, attackDamage: 30, attackCooldown: 1.3, attackRange: 170, sightRange: 260 },
      projectile: { style: 'beam', speed: 0, color: '#c8b27a', weaken: { amount: 0.15, duration: 3 } },
      visual: { hull: 'chevron', size: 10, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'oy_chain',
      name: '사슬 망령',
      description: '상여를 묶던 쇠사슬을 끄는 망령. 가까이 붙어 사슬을 휘둘러 앞쪽 적을 한꺼번에 때리고, 공포에 질려 달아나는 적을 1.2초 동안 그 자리에 묶습니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 100, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 860, armor: 5, moveSpeed: 82, attackDamage: 42, attackCooldown: 1.1, attackRange: 60, sightRange: 260 },
      projectile: { style: 'beam', speed: 0, color: '#8a7a5a', chainFeared: 1.2, cleave: { radius: 80, arc: 75 } },
      visual: { hull: 'triangle', size: 12, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'oy_bearer',
      name: '장송 기수',
      description: '낡은 만장을 든 망령. 곁(170 안)의 아군 모두의 공격 속도를 25% 높입니다. 직접 공격은 약합니다.',
      side: 'player',
      tags: ['mech', 'support'],
      cost: { alloy: 130, ether: 20 },
      buildTime: 10,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 560, armor: 3, moveSpeed: 62, attackDamage: 9, attackCooldown: 1, attackRange: 190, sightRange: 300 },
      projectile: { style: 'beam', speed: 0, color: '#c8b27a' },
      visual: { hull: 'circle', size: 13, locomotion: 'hover' },
      aura: { id: 'oy_bannerAura', radius: 170, modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.2 }] },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'oy_toll',
      name: '조종',
      description: '지정한 곳에 조종(弔鐘)이 한 번 울립니다. 주변(110)의 적이 1.5초 동안 공포에 질려 달아납니다(보스는 느려지고 겁먹음).',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'fear', radius: 110, seconds: 1.5 }],
      fx: { shake: 0.12, particles: 'smoke', color: '#c8b27a' },
      glyph: '◓',
    },
    {
      id: 'oy_mourning',
      name: '상복 그림자',
      description: '지정 구역의 적에게 상복 그림자가 드리워, 8초 동안 받는 피해가 20% 늘어납니다.',
      cooldown: 40,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'mark', radius: 150, duration: 8, damageTaken: 0.2 }],
      fx: { shake: 0.1, particles: 'smoke', color: '#8a7a5a' },
      glyph: '☗',
    },
    {
      id: 'oy_farewell',
      name: '마지막 배웅',
      description: '지정 구역에서 체력이 35% 아래로 떨어진 내 병력이 2.5초 동안 어떤 피해도 받지 않습니다.',
      cooldown: 60,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'ward', radius: 180, seconds: 2.5, below: 0.35 }],
      fx: { shake: 0.08, particles: 'energy', color: '#efe2b8' },
      glyph: '☁',
    },
  ],
  deputy: {
    passive: {
      id: 'oy_deputyDread',
      name: '먼 종소리',
      description: '모든 아군의 공격력이 6% 높아집니다. 공포에 질렸거나 겁먹은 적에게는 피해를 15% 더 줍니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.06 }, { stat: 'dread', op: 'add', value: 0.15 }],
    },
    skill: {
      id: 'oy_deputyToll',
      name: '조종',
      description: '지정한 곳에 종이 한 번 울립니다. 주변(90)의 적이 1.2초 동안 공포에 질려 달아납니다(보스는 느려지고 겁먹음).',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'fear', radius: 90, seconds: 1.2 }],
      fx: { shake: 0.1, particles: 'smoke', color: '#c8b27a' },
      glyph: '◓',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_oyBronze',
      name: '청동 종 다시 부어',
      description: '오연의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (오연 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: OY }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: OY }],
      glyph: '⬢',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'oy_keener' }, { type: 'unlockUnit', unitId: 'oy_chain' }, { type: 'unlockSkill', skillId: 'oy_toll' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'oy_bearer' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockSkill', skillId: 'oy_mourning' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['oy_chain'] } }, label: '사슬 망령 최대 체력 +10%' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'oy_farewell' },
      { type: 'skillTweak', skillId: 'oy_toll', effectScale: 1.3, label: '조종 공포 시간 +30%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['oy_keener'] } }, label: '곡하는 그림자 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['oy_chain'] } }, label: '사슬 망령 공격력 +10%' },
      { type: 'skillTweak', skillId: 'oy_mourning', cooldownMul: 0.8, label: '상복 그림자 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['oy_bearer'] } }, label: '장송 기수 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: OY }, label: '오연의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'oy_toll', cooldownMul: 0.8, label: '조종 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: OY }, label: '오연의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: OY }, label: '[극의] 오연의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'oy_farewell', cooldownMul: 0.75, label: '[극의] 마지막 배웅 재사용 -25%' },
    ] },
  ],
};

export default commander;
