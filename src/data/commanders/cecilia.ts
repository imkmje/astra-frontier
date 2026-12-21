import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 세실리아 — 천인 기원 네 번째 사령관 (5.37). 칭호 「거울 기사」. 영웅형이 아닌 일반형.
 * 정체성: 성소 법정의 문을 지키던 기사. 얼굴이 보이지 않는 갑주 존재(엑스마키나·아우레아·카논과 같은 집안).
 *   거울처럼 매끈한 은빛 투구 면, 흰 도자기 갑주에 금테, 등 뒤에 푸른 흰빛 후광. 조용하고 단정한 말투(여성 목소리). "빛은 돌아간다."
 *  - 고유 장치 「거울판」: 15초마다 하나, 둘까지 모아 둔다. 누른 곳에 거울판을 세운다(동시에 셋, 30초, 금 다섯 번이면 깨짐).
 *    거울판 둘레(90)의 아군을 노린 적 원거리 공격은 거울판이 대신 받고 쏜 적에게 되돌린다. 근접으로 친 적은 눈부심(2초, 이동·공격 속도 -30%).
 *    아군 원거리 공격이 거울판 곁의 적을 맞히면 +30%, 300 안의 다른 적에게 한 번 튀어 60% (거울판마다 초당 4번).
 *  - 궁극기 「만화경」: 15초 동안 모든 아군 공격이 250 안의 다른 적에게 한 번 튀어 60% 피해. 시작할 때 거울판 금이 모두 지워진다.
 * 병력은 성소 문지기들: 거울 방패병 · 반사 궁수 · 빛 기둥 성상.
 */
const IDS = ['cc_shield', 'cc_archer', 'cc_statue'];
const MINE: UnitFilter = { unitIds: IDS };
const SILVER = '#e8eef8';
const LIGHT = '#cfe6ff';
const GOLD = '#f2d27a';

const commander: CommanderDef = {
  id: 'cecilia',
  name: '세실리아',
  title: '거울 기사',
  origin: '천인',
  description: '“빛은 돌아간다.” 성소 법정의 문을 지키던 천인 기사. 거울처럼 매끈한 은빛 투구 아래로 얼굴은 보이지 않고, 흰 도자기 갑주에 금테를 둘렀습니다. 싸움터에 키 큰 거울판을 세워, 아군을 노린 적의 화살과 포탄을 대신 받아 쏜 적에게 되돌려 보냅니다. 아군 궁수와 성상의 빛은 거울판에 닿으면 더 세지고 다른 적에게 한 번 더 튑니다.',
  themeColor: LIGHT,
  order: 48,
  startingSquad: [{ unitId: 'cc_shield', count: 4 }, { unitId: 'cc_archer', count: 1 }],
  ultimate: {
    name: '만화경',
    description: '하늘에 거대한 만화경 무늬가 열리고, 빛이 적 사이를 튕겨 다닙니다. 15초 동안 모든 아군 공격(근접 포함)이 맞힌 적 곁(250)의 다른 적 하나에게 한 번 더 튀어 60% 피해를 줍니다. 시작할 때 서 있는 내 거울판의 금이 모두 지워집니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'kaleidoscope', duration: 15, range: 250, mul: 0.6 },
    fx: { shake: 0.2, flash: true, particles: 'energy', color: LIGHT },
  },
  mechanic: {
    type: 'mirror',
    name: '거울판',
    description: '15초마다 거울판이 하나 모이고, 둘까지 모아 둡니다. 버튼을 누른 뒤 내 병력 곁(500 안)의 땅을 누르면 키 큰 거울판이 섭니다(동시에 셋까지, 넘치면 가장 오래된 것이 깨짐). 거울판은 30초 동안 서 있고 금이 다섯 번 가면 깨집니다. 거울판 둘레(90) 안의 아군을 노린 적 원거리 공격은 거울판이 대신 받고(금 1), 같은 피해를 쏜 적에게 되돌려 줍니다. 근접으로 거울판을 친 적은 금 1을 내고 2초 동안 눈이 부셔 이동·공격 속도가 30% 느려집니다. 아군 원거리 공격이 거울판 둘레(90) 안의 적을 맞히면 피해가 30% 늘고, 300 안의 다른 적 하나에게 한 번 튀어 60% 피해를 줍니다(거울판마다 1초에 4번까지).',
    unitId: 'cc_mirror',
    recharge: 15,
    maxCharges: 2,
    maxPlates: 3,
    maxDistance: 500,
    duration: 30,
    cracks: 5,
    guard: 90,
    boost: 0.3,
    bounceRange: 300,
    bounceMul: 0.6,
    perSec: 4,
    dazzle: 2,
    dazzleSlow: 0.3,
  },
  passive: {
    id: 'cc_straightLight',
    name: '곧은 빛',
    description: '빛은 휘지 않고 멀리 갑니다. 반사 궁수와 빛 기둥 성상의 사거리 +6%.',
    modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.06, filter: { unitIds: ['cc_archer', 'cc_statue'] } }],
  },
  doctrines: [
    { id: 'cc_docShield', name: '방패 교리', unlockLevel: 6,
      description: '곧은 빛 대신: 거울 방패병의 최대 체력이 12% 늘고 장갑이 1 오릅니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.12, filter: { unitIds: ['cc_shield'] } }, { stat: 'armor', op: 'add', value: 1, filter: { unitIds: ['cc_shield'] } }] },
    { id: 'cc_docArcher', name: '궁수 교리', unlockLevel: 10,
      description: '곧은 빛 대신: 반사 궁수의 공격력이 10%, 공격 속도가 6% 늘어납니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['cc_archer'] } }, { stat: 'attackCooldown', op: 'mul', value: -0.06, filter: { unitIds: ['cc_archer'] } }] },
    { id: 'cc_docStatue', name: '성상 교리', unlockLevel: 15,
      description: '곧은 빛 대신: 빛 기둥 성상의 최대 체력이 15%, 사거리가 8% 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.15, filter: { unitIds: ['cc_statue'] } }, { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['cc_statue'] } }] },
  ],
  units: [
    {
      id: 'cc_shield',
      name: '거울 방패병',
      description: '몸을 다 가리는 둥근 거울 방패를 든 성소 문지기. 짧은 칼로 앞의 적을 벱니다. 받는 적 원거리 공격 피해의 20%를 쏜 적에게 되돌려 보냅니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 260, armor: 4, moveSpeed: 64, attackDamage: 10, attackCooldown: 0.7, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: SILVER, cleave: { radius: 50, arc: 70 } },
      rangedReflect: 0.2,
      visual: { hull: 'circle', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'cc_archer',
      name: '반사 궁수',
      description: '몸보다 큰 흰 활을 든 가는 궁수. 등에 작은 거울 날개를 달았습니다. 거울판 곁의 적을 맞힌 화살은 더 세게 박히고, 다른 적에게 한 번 더 튑니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 105, ether: 15 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 160, armor: 0, moveSpeed: 62, attackDamage: 17, attackCooldown: 0.95, attackRange: 280, sightRange: 320 },
      projectile: { style: 'tracer', speed: 760, color: LIGHT, trailLength: 14 },
      visual: { hull: 'triangle', size: 9, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'cc_statue',
      name: '빛 기둥 성상',
      description: '보병보다 훨씬 큰, 떠 있는 흰 성상. 머리 위에 빛 고리가 돌고, 가슴의 거울 렌즈로 빛 기둥을 쏩니다. 거울판 곁의 적을 맞히면 광선이 셋으로 갈라져 곁의 다른 적들에게 튑니다. 한 번에 셋까지.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 250, ether: 55 },
      buildTime: 9,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1200, armor: 5, moveSpeed: 42, attackDamage: 30, attackCooldown: 0.85, attackRange: 300, sightRange: 340 },
      projectile: { style: 'beam', speed: 0, color: LIGHT },
      mirrorSplit: 3,
      visual: { hull: 'diamond', size: 12, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'cc_flare',
      name: '빛 모으기',
      description: '서 있는 내 거울판이 모두 빛을 모아, 3초 뒤 저마다 둘레(150)의 적에게 80 피해를 줍니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'global' },
      effects: [{ kind: 'mirrorFlare', delay: 3, radius: 150, damage: 80 }],
      fx: { shake: 0.05, particles: 'energy', color: GOLD },
      glyph: '✦',
    },
    {
      id: 'cc_polish',
      name: '거울 닦기',
      description: '서 있는 내 거울판의 금을 모두 지우고, 저마다 서 있는 시간을 10초 늘립니다.',
      cooldown: 22,
      etherCost: 15,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'mirrorPolish', extend: 10 }],
      fx: { shake: 0.02, particles: 'energy', color: SILVER },
      glyph: '✧',
    },
    {
      id: 'cc_glare',
      name: '눈부심',
      description: '지정한 곳(반지름 220)에 번쩍 빛을 터뜨립니다. 안의 적은 4초 동안 공격 속도가 40% 느려집니다(보스는 절반).',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 220 },
      effects: [{ kind: 'glare', radius: 220, duration: 4, slow: 0.4 }],
      fx: { shake: 0.03, flash: true, particles: 'energy', color: LIGHT },
      glyph: '☼',
    },
  ],
  deputy: {
    passive: {
      id: 'cc_deputyGuard',
      name: '은빛 방패',
      description: '세실리아가 방패 드는 법을 일러 줍니다. 모든 병력 받는 피해 -3%.',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.03 }],
    },
    skill: {
      id: 'cc_deputyMirror',
      name: '거울판 세우기',
      description: '누른 곳에 거울판 하나를 20초 동안 세웁니다. 둘레(90)의 아군을 노린 적 원거리 공격을 대신 받아 되돌리고, 아군 원거리 공격을 세게 하고 튕깁니다(금 다섯 번이면 깨짐).',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'mirrorPlace', radius: 90, duration: 20 }],
      fx: { shake: 0.02, particles: 'energy', color: SILVER },
      glyph: '▯',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ccSilver',
      name: '은 도금',
      description: '세실리아의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (세실리아 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '◇',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'cc_shield' }, { type: 'unlockUnit', unitId: 'cc_archer' }, { type: 'unlockSkill', skillId: 'cc_flare' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['cc_shield'] } }, label: '거울 방패병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'cc_statue' }, { type: 'unlockSkill', skillId: 'cc_polish' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'cc_glare' },
      { type: 'skillTweak', skillId: 'cc_flare', cooldownMul: 0.85, label: '빛 모으기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['cc_archer'] } }, label: '반사 궁수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['cc_statue'] } }, label: '빛 기둥 성상 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'cc_polish', cooldownMul: 0.8, label: '거울 닦기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['cc_statue'] } }, label: '빛 기둥 성상 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '세실리아의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'cc_glare', cooldownMul: 0.8, label: '눈부심 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['cc_archer'] } }, label: '반사 궁수 공격 속도 +7%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '세실리아의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 세실리아의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'cc_flare', cooldownMul: 0.75, label: '[극의] 빛 모으기 재사용 -25%' },
    ] },
  ],
};

export default commander;
