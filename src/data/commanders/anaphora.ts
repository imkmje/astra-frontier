import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 아나포라 — 망령의 대답하는 산울림 (6.2). 죽은 이의 넋이 아니라 소리다. 영웅형이 아닌 일반형.
 * 정체성: 아무도 살지 않던 골짜기에 천 년 동안 쌓인 소리가 뜻을 갖게 되었다. 남의 말밖에 못 하다가 처음으로 제 말을 찾는다.
 *   "…누구냐고? …누구냐고. 나도 그게 궁금했어."
 *  - 고유 장치 「따라 하기」: 마지막에 쓰인 스킬(내 것·부관 것·AI 아군 것)을 누른 곳에서 더 약하게 다시. (규칙은 engine/mimic.ts)
 *  - 패시브 「메아리 셈」: 스킬이 쓰일 때마다 공격이 빨라진다.
 *  - 궁극기 「골짜기의 합창」: 들은 서로 다른 스킬 넷이 차례로.
 * 병력: 대답꾼 · 빈 종루 · 먼 골짜기. 모두 소리가 깃든 돌과 놋쇠다.
 */
const IDS = ['an_answer', 'an_belfry', 'an_valley'];
const MINE: UnitFilter = { unitIds: IDS };
const JADE = '#6fe3c1';
const PALE = '#d9fff2';

const commander: CommanderDef = {
  id: 'anaphora',
  name: '아나포라',
  title: '대답하는 산울림',
  origin: '잔향',
  description: '“…누구냐고? …누구냐고. 나도 그게 궁금했어.” 아무도 살지 않던 골짜기에 천 년 동안 쌓인 소리가 뜻을 갖게 되었습니다. 전장에서 마지막에 쓰인 스킬을 듣고, 원하는 때와 곳에서 에테르 없이 따라 합니다. 부관과 AI 아군의 스킬도 따라 할 수 있습니다.',
  themeColor: JADE,
  order: 71,
  startingSquad: [{ unitId: 'an_answer', count: 4 }, { unitId: 'an_belfry', count: 1 }],
  ultimate: {
    name: '골짜기의 합창',
    description: '골짜기가 들은 것을 모두 돌려줍니다. 지금까지 들은 서로 다른 스킬 네 가지가 고른 곳 주변에서 0.6초마다 하나씩, 원래의 80% 세기로 일어납니다. 네 가지를 다 듣지 못했으면 모자란 만큼 「외침」이 울립니다.',
    targeting: { type: 'point', previewRadius: 190 },
    effects: [],
    special: { kind: 'valleyChoir', count: 4, gap: 0.6, power: 0.8, spread: 75 },
    fx: { shake: 0.15, flash: false, particles: 'energy', color: JADE },
  },
  mechanic: {
    type: 'mimic',
    name: '따라 하기',
    description: '전장에서 마지막에 쓰인 스킬을 기억합니다. 내 스킬, 부관의 스킬, AI 아군의 스킬을 모두 듣습니다. 막대가 차면(22초) 누른 곳에서 그 스킬이 60% 세기로 다시 일어납니다. 에테르는 들지 않습니다. 버튼에 지금 기억한 스킬이 보입니다. 궁극기와 고유 장치, 지도 전체에 쓰는 스킬, 영웅이 몸으로 쓰는 스킬은 따라 하지 못하고, 병력을 부르는 스킬은 절반만 부릅니다.',
    recharge: 22, power: 0.6,
  },
  passive: {
    id: 'an_count',
    name: '메아리 셈',
    description: '누구든 스킬을 쓸 때마다 8초 동안 아나포라의 병력이 4% 더 빨리 공격합니다. 다섯 번까지 겹치고, 따라 한 스킬도 셉니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 따라 하는 법이 바뀐다 (규칙은 engine/mimic.ts, id 로 갈라 넣는다)
    { id: 'an_docClear', name: '또렷한 메아리 교리', unlockLevel: 6,
      description: '메아리 셈 대신: 따라 한 스킬이 원래의 90% 세기로 일어납니다. 대신 막대가 차는 데 34초가 걸립니다.',
      modifiers: [] },
    { id: 'an_docLong', name: '긴 메아리 교리', unlockLevel: 10,
      description: '메아리 셈 대신: 따라 한 스킬이 40% 세기로 일어나고, 1.6초 뒤 같은 곳에서 한 번 더 일어납니다.',
      modifiers: [] },
    { id: 'an_docOwn', name: '제 목소리 교리', unlockLevel: 15,
      description: '메아리 셈 대신: 아나포라의 스킬만 기억합니다. 부관과 AI 아군의 스킬은 듣지 않습니다. 대신 75% 세기로 일어나고 막대가 18초 만에 찹니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'an_answer',
      name: '대답꾼',
      description: '골짜기의 돌조각에 대답 소리가 깃들었습니다. 들은 소리를 물결로 돌려보내 적을 때립니다(160). 값이 싸고 빨리 나옵니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 330, armor: 0, moveSpeed: 64, attackDamage: 21, attackCooldown: 0.8, attackRange: 160, sightRange: 270 },
      projectile: { style: 'tracer', speed: 560, color: JADE, trailLength: 14 },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'an_belfry',
      name: '빈 종루',
      description: '종이 떨어져 나간 종루. 종이 없어도 맞으면 울립니다. 앞줄에서 버티며, 맞을 때마다(1.2초에 한 번) 주변(75)의 적에게 14 피해를 줍니다.',
      side: 'player',
      tags: ['armored'],
      cost: { alloy: 120, ether: 10 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 940, armor: 4, moveSpeed: 52, attackDamage: 30, attackCooldown: 1.2, attackRange: 50, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: PALE, cleave: { radius: 54, arc: 80 } },
      visual: { hull: 'square', size: 13, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'an_valley',
      name: '먼 골짜기',
      description: '마주 선 두 절벽이 통째로 걸어 다닙니다. 그 사이에서 모인 소리를 멀리(260) 쏘아 맞은 곳 주변(60)을 때리고, 1초 뒤 같은 곳이 40% 세기로 한 번 더 울립니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 210, ether: 40 },
      buildTime: 11,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 980, armor: 3, moveSpeed: 42, attackDamage: 98, attackCooldown: 2.2, attackRange: 260, sightRange: 340 },
      projectile: { style: 'shell', speed: 460, color: JADE, splashRadius: 60, trailLength: 24, again: { delay: 1, share: 0.4 } },
      visual: { hull: 'diamond', size: 16, locomotion: 'legs' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'an_shout',
      name: '외침',
      description: '지정한 곳(반경 120)의 적에게 170 피해를 줍니다. 1초 뒤 같은 곳이 다시 울려 70 피해를 더 줍니다.',
      cooldown: 15,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'shoutOut', radius: 120, damage: 170, echo: 70, delay: 1 }],
      fx: { shake: 0.05, particles: 'energy', color: JADE },
      glyph: '◎',
    },
    {
      id: 'an_still',
      name: '고요',
      description: '지정한 곳(반경 150)의 소리를 모두 지웁니다. 안에 있는 적은 3초 동안 공격하지 못합니다. 보스는 공격을 멈추지 않지만 3초 동안 40% 느려집니다.',
      cooldown: 24,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'stillness', radius: 150, sec: 3, bossSlow: 0.4 }],
      fx: { shake: 0, particles: 'energy', color: JADE },
      glyph: '○',
    },
    {
      id: 'an_return',
      name: '맞받아치기',
      description: '지정한 곳(반경 160)의 아군이 6초 동안, 받은 피해의 40%를 때린 적에게 돌려줍니다. 돌려준 피해는 장갑으로 막지 못합니다.',
      cooldown: 22,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'giveBack', radius: 160, sec: 6, share: 0.4 }],
      fx: { shake: 0, particles: 'energy', color: JADE },
      glyph: '◗',
    },
  ],
  deputy: {
    passive: {
      id: 'an_deputyHum',
      name: '뒤따르는 소리',
      description: '병력의 발소리와 총소리가 한 박자 늦게 한 번 더 들립니다. 모든 병력의 공격 속도가 5%, 공격력이 2% 늘어납니다.',
      modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.048 }, { stat: 'attackDamage', op: 'mul', value: 0.02 }],
    },
    skill: {
      id: 'an_deputyShout',
      name: '외침',
      description: '지정한 곳(반경 110)의 적에게 130 피해를 줍니다. 1초 뒤 같은 곳이 다시 울려 50 피해를 더 줍니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'shoutOut', radius: 110, damage: 130, echo: 50, delay: 1 }],
      fx: { shake: 0.05, particles: 'energy', color: JADE },
      glyph: '◎',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_anLayer',
      name: '쌓인 소리',
      description: '아나포라의 병력 공격력이 단계마다 6%, 최대 체력이 5% 늘어납니다. (아나포라 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '≋',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'an_answer' }, { type: 'unlockUnit', unitId: 'an_belfry' }, { type: 'unlockSkill', skillId: 'an_shout' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['an_belfry'] } }, label: '빈 종루 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'an_valley' }, { type: 'unlockSkill', skillId: 'an_still' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'an_return' },
      { type: 'skillTweak', skillId: 'an_shout', cooldownMul: 0.85, label: '외침 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['an_answer'] } }, label: '대답꾼 공격력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['an_valley'] } }, label: '먼 골짜기 공격력 +8%' },
      { type: 'skillTweak', skillId: 'an_still', cooldownMul: 0.85, label: '고요 재사용 -15%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['an_valley'] } }, label: '먼 골짜기 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '아나포라의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'an_return', cooldownMul: 0.8, label: '맞받아치기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: { unitIds: ['an_answer'] } }, label: '대답꾼 공격 속도 +9%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.05, filter: MINE }, label: '아나포라의 병력 사거리 +5%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 아나포라의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'an_shout', cooldownMul: 0.75, label: '[극의] 외침 재사용 -25%' },
    ] },
  ],
};

export default commander;
