import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 에딕트 — 개척 연합의 버려진 포대 (6.1). 사람이 아니라 자동 포대다. 영웅형이 아닌 일반형.
 * 정체성: 제5개척단이 끄지 못하고 떠난 포대. 「기지 반경 안의 모든 움직임을 쏘라」는 한 줄을 수십 년 지키다, 이제 제 명령문을 스스로 고쳐 쓴다.
 *   "명령을 확인합니다. ‘모두’에 당신도 들어갑니까?"
 *  - 고유 장치 「명령문」: 누구를 · 어떻게를 골라 한 문장을 만들면 내 병력 모두가 따른다. 지킬수록 강해진다. (규칙은 engine/writ.ts)
 *  - 패시브 「오래된 명령」: 다 쌓이면 덜 맞는다.
 *  - 궁극기 「마지막 줄을 지운다」: 「어떻게」 셋이 모두 걸린다.
 * 병력: 바퀴 포탑 · 방벽 굴착기 · 걷는 포대. 모두 버려진 기지의 기계다.
 */
const IDS = ['ed_wheel', 'ed_dozer', 'ed_walker'];
const MINE: UnitFilter = { unitIds: IDS };
const AMBER = '#ffb44a';

const commander: CommanderDef = {
  id: 'edict',
  name: '에딕트',
  title: '버려진 포대',
  origin: '강철',
  description: '“명령을 확인합니다. ‘모두’에 당신도 들어갑니까?” 주인 없는 기지를 수십 년 지킨 자동 포대. 누구를 어떻게 상대할지 한 문장으로 정하면 병력 모두가 그대로 움직입니다. 같은 문장을 오래 지킬수록 강해집니다.',
  themeColor: '#a9b27a',
  order: 70,
  startingSquad: [{ unitId: 'ed_wheel', count: 3 }, { unitId: 'ed_dozer', count: 2 }],
  ultimate: {
    name: '마지막 줄을 지운다',
    description: '포대가 제 명령문의 마지막 줄을 지웁니다. 12초 동안 「쏜다·막는다·쫓는다」 셋이 모두 걸리고, 지켜서 쌓인 공격력이 곧바로 최대가 됩니다. 쓰는 순간 모든 병력이 최대 체력의 20%를 회복합니다. 끝난 뒤에도 쌓인 공격력은 명령문을 바꿀 때까지 남습니다. 땅을 고르지 않고 바로 씁니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'lastLine', duration: 12, attack: 0.15, heal: 0.2 },
    fx: { shake: 0.1, flash: false, particles: 'energy', color: AMBER },
  },
  mechanic: {
    type: 'writ',
    name: '명령문',
    description: '「누구를」과 「어떻게」를 골라 한 문장을 만들면 에딕트의 병력이 모두 따릅니다. 누구를: 가까운 적·큰 적·다친 적 가운데 먼저 노릴 적. 어떻게: 쏜다(사거리 +12%)·막는다(받는 피해 -15%)·쫓는다(이동 속도 +20%, 공격 속도 +9%) 가운데 하나. 같은 문장을 지키면 10초마다 공격력이 3%씩, 15%까지 늘어납니다. 문장을 바꾸면 처음부터 다시 쌓입니다. 처음에는 「가까운 적을 쏜다」입니다.',
    recharge: 6, shoot: 0.12, guard: 0.15, chase: 0.2, haste: 0.08, every: 10, step: 0.03, max: 0.15,
  },
  passive: {
    id: 'ed_old',
    name: '오래된 명령',
    description: '명령문을 지켜서 공격력이 최대로 쌓이면, 에딕트의 병력이 받는 피해가 8% 줄어듭니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 명령문의 규칙이 바뀐다 (규칙은 engine/writ.ts, id 로 갈라 넣는다)
    { id: 'ed_docLine', name: '한 줄 교리', unlockLevel: 6,
      description: '오래된 명령 대신: 명령문을 한 번 바꾸면 30초 동안 다시 바꿀 수 없습니다. 대신 지켜서 쌓이는 공격력이 10초마다 5%, 최대 25%가 됩니다.',
      modifiers: [] },
    { id: 'ed_docRewrite', name: '고쳐 쓰기 교리', unlockLevel: 10,
      description: '오래된 명령 대신: 명령문을 바꿀 때마다 6초 동안 모든 병력의 공격 속도가 30% 빨라집니다. 바꾸기까지 12초가 걸리고, 지켜서 쌓이는 공격력은 없습니다.',
      modifiers: [] },
    { id: 'ed_docBoth', name: '덧붙임 교리', unlockLevel: 15,
      description: '오래된 명령 대신: 「어떻게」를 둘까지 함께 걸 수 있습니다. 효과는 각각 60%가 됩니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'ed_wheel',
      name: '바퀴 포탑',
      description: '정비 수레에 얹힌 채 버려졌던 작은 포탑. 두 포신을 번갈아 쏘며(190) 값이 싸고 빨리 나옵니다.',
      side: 'player',
      tags: ['vehicle'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 300, armor: 1, moveSpeed: 66, attackDamage: 17, attackCooldown: 0.7, attackRange: 190, sightRange: 280 },
      projectile: { style: 'tracer', speed: 760, color: AMBER, trailLength: 20 },
      visual: { hull: 'square', size: 10, locomotion: 'wheels' },
      role: 'back',
    },
    {
      id: 'ed_dozer',
      name: '방벽 굴착기',
      description: '방벽 쌓던 굴착기. 넓은 쇠날을 앞세워 적의 총알을 몸으로 막고, 날로 앞의 적을 함께 밀어 칩니다.',
      side: 'player',
      tags: ['vehicle', 'armored'],
      cost: { alloy: 130, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1000, armor: 6, moveSpeed: 56, attackDamage: 34, attackCooldown: 1.3, attackRange: 46, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: AMBER, cleave: { radius: 52, arc: 100 } },
      visual: { hull: 'square', size: 15, locomotion: 'tracks' },
      role: 'front',
    },
    {
      id: 'ed_walker',
      name: '걷는 포대',
      description: '기지 모서리를 지키던 대포가 네 다리로 일어섰습니다. 멀리서(300) 무거운 포탄을 쏘아 맞은 자리 주변(55)까지 때립니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 260, ether: 50 },
      buildTime: 12,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1050, armor: 5, moveSpeed: 42, attackDamage: 125, attackCooldown: 2.6, attackRange: 300, sightRange: 370 },
      projectile: { style: 'shell', speed: 560, color: AMBER, splashRadius: 55, trailLength: 26 },
      visual: { hull: 'square', size: 17, locomotion: 'legs' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'ed_underline',
      name: '밑줄',
      description: '지정한 곳에서 가장 큰 적 하나에 호박빛 밑줄을 긋습니다. 8초 동안 사거리 안팎의 아군이 모두 그 적을 먼저 노리고, 그 적이 받는 피해가 30% 늘어납니다. 보스는 15%만 늘어납니다.',
      cooldown: 18,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90, fixed: true },
      effects: [{ kind: 'underline', pick: 90, vuln: 0.3, boss: 0.15, sec: 8 }],
      fx: { shake: 0, particles: 'energy', color: AMBER },
      glyph: '▁',
    },
    {
      id: 'ed_exempt',
      name: '예외 조항',
      description: '지정한 곳(반경 120)의 아군을 명령에서 잠시 뺍니다. 4초 동안 피해를 받지 않고 최대 체력의 15%를 회복합니다. 대신 그동안 공격하지 않습니다.',
      cooldown: 26,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'exempt', radius: 120, sec: 4, heal: 0.15 }],
      fx: { shake: 0, particles: 'energy', color: AMBER },
      glyph: '▢',
    },
    {
      id: 'ed_reread',
      name: '다시 읽기',
      description: '명령문을 처음부터 다시 읽습니다. 8초 동안 「어떻게」의 효과가 두 배가 됩니다. 쏜다는 사거리 24%, 막는다는 받는 피해 30% 감소, 쫓는다는 이동 속도 40%가 됩니다.',
      cooldown: 28,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'reread', sec: 8, mul: 2 }],
      fx: { shake: 0, particles: 'energy', color: AMBER },
      glyph: '≡',
    },
  ],
  deputy: {
    passive: {
      id: 'ed_deputyWatch',
      name: '수십 년 보초',
      description: '에딕트가 사격 순서를 정리해 줍니다. 모든 병력의 공격력이 5%, 최대 체력이 3% 늘어납니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }, { stat: 'maxHp', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'ed_deputyUnderline',
      name: '밑줄',
      description: '지정한 곳에서 가장 큰 적 하나에 밑줄을 긋습니다. 7초 동안 아군이 모두 그 적을 먼저 노리고, 그 적이 받는 피해가 25% 늘어납니다. 보스는 13%만 늘어납니다.',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90, fixed: true },
      effects: [{ kind: 'underline', pick: 90, vuln: 0.25, boss: 0.13, sec: 7 }],
      fx: { shake: 0, particles: 'energy', color: AMBER },
      glyph: '▁',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_edPlate',
      name: '덧댄 철판',
      description: '에딕트의 병력 공격력이 단계마다 6%, 최대 체력이 5% 늘어납니다. (에딕트 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '◈',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ed_wheel' }, { type: 'unlockUnit', unitId: 'ed_dozer' }, { type: 'unlockSkill', skillId: 'ed_underline' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ed_dozer'] } }, label: '방벽 굴착기 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ed_walker' }, { type: 'unlockSkill', skillId: 'ed_exempt' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ed_reread' },
      { type: 'skillTweak', skillId: 'ed_underline', cooldownMul: 0.85, label: '밑줄 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['ed_wheel'] } }, label: '바퀴 포탑 공격력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['ed_walker'] } }, label: '걷는 포대 공격력 +8%' },
      { type: 'skillTweak', skillId: 'ed_exempt', cooldownMul: 0.8, label: '예외 조항 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ed_walker'] } }, label: '걷는 포대 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '에딕트의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ed_reread', cooldownMul: 0.8, label: '다시 읽기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: { unitIds: ['ed_wheel'] } }, label: '바퀴 포탑 공격 속도 +9%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.05, filter: MINE }, label: '에딕트의 병력 사거리 +5%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 에딕트의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'ed_underline', cooldownMul: 0.75, label: '[극의] 밑줄 재사용 -25%' },
    ] },
  ],
};

export default commander;
