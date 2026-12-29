import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 나디르 — 위상 기원 여섯째 사령관 (5.106). 칭호 「거꾸로 걷는 이」. 영웅형이 아닌 일반형.
 * 정체성: 태어날 때부터 위아래가 뒤집힌 위상 종족. 남들의 하늘이 이 이에게는 발밑이다. 느긋하고 싱거운 농담을 하는 해요체.
 *   "저만 거꾸로예요? 저는 다들 거꾸로인 줄 알았는데."
 *  - 고유 장치 「들어 올리기」: 땅을 누르면 그 둘레의 적이 뜨고, 다시 누르면 그 자리로 던진다. (규칙은 engine/weight.ts)
 *  - 패시브 「남은 무게」: 떨어진 자리의 적이 느려지고 더 아프게 맞는다.
 *  - 궁극기 「세 번 뒤집히는 하늘」: 넓은 곳의 위아래가 세 번 뒤집힌다.
 * 병력은 거꾸로 선 위상 병사: 추 파수꾼 · 낙하 사수 · 거꾸로 선 탑.
 */
const IDS = ['nd_plumb', 'nd_slinger', 'nd_spire'];
const MINE: UnitFilter = { unitIds: IDS };
const VOID = '#7fe9ff';

const commander: CommanderDef = {
  id: 'nadir',
  name: '나디르',
  title: '거꾸로 걷는 이',
  origin: '위상',
  description: '“저만 거꾸로예요? 저는 다들 거꾸로인 줄 알았는데.” 위아래가 뒤집힌 채 태어난 위상 종족. 적 무리를 공중에 띄운 뒤 원하는 곳에 떨어뜨립니다. 많이 띄울수록 무겁게 떨어지고, 다른 적 무리 위에 떨어뜨리면 양쪽 모두 피해를 받습니다.',
  themeColor: '#8fb4ff',
  order: 56,
  startingSquad: [{ unitId: 'nd_plumb', count: 3 }, { unitId: 'nd_slinger', count: 2 }],
  ultimate: {
    name: '세 번 뒤집히는 하늘',
    description: '누른 곳 주변(310)의 위아래가 1.5초마다 한 번씩, 세 번 뒤집힙니다. 뒤집힐 때마다 적이 떠올랐다가 땅에 처박혀 170 피해를 입고, 마지막에는 300 피해를 입습니다. 떠 있는 동안에는 움직이지도 쏘지도 못합니다. 보스는 뜨지 않고 느려지며, 피해를 절반만 받습니다.',
    targeting: { type: 'point', previewRadius: 310 },
    effects: [],
    special: { kind: 'threeFalls', falls: 3, every: 1.5, reach: 310, damage: 170, last: 300, bossMul: 0.5 },
    fx: { shake: 0.15, flash: false, particles: 'sparks', color: VOID },
  },
  mechanic: {
    type: 'gravity',
    name: '들어 올리기',
    description: '15초마다 1회씩 충전되며, 최대 2회까지 쌓입니다. 버튼을 누른 뒤 내 병력 곁(420 안)의 적을 누르면 그 주변(반경 115)의 적이 4초 동안 공중에 뜹니다. 뜬 적은 움직이지도 쏘지도 못합니다. 그동안 버튼을 다시 누르고 360 안의 땅을 고르면 뜬 적을 모두 그리로 던집니다. 기본 피해는 60이고, 띄운 적의 무게 1마다 14씩 늘어납니다(보병 1·장갑 2·중장 3, 합계 14까지). 던지지 않으면 제자리에 떨어지고 피해는 60%입니다. 보스는 뜨지 않고 느려집니다.',
    recharge: 15, maxCharges: 2, maxDistance: 420, radius: 115, hang: 4, reach: 360, base: 60, perMass: 14, maxMass: 14,
  },
  passive: {
    id: 'nd_weight',
    name: '남은 무게',
    description: '들어 올렸다 떨어뜨린 자리의 적은 4초 동안 35% 느려지고 피해를 15% 더 받습니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 떨어지는 규칙이 바뀐다 (규칙은 engine/weight.ts, id 로 갈라 넣는다)
    { id: 'nd_docWell', name: '깊은 우물 교리', unlockLevel: 6,
      description: '남은 무게 대신: 적을 떨어뜨린 자리가 움푹 꺼지며 주변(260)의 적을 가운데로 끌어당깁니다. 떨어뜨린 곳에 적이 한데 뭉쳐, 다음에 들어 올리기 좋아집니다.',
      modifiers: [] },
    { id: 'nd_docLight', name: '가벼운 발 교리', unlockLevel: 10,
      description: '남은 무게 대신: 적을 들어 올리는 순간 주변(300)의 아군도 가벼워집니다. 7초 동안 이동 속도가 25%, 공격 속도가 18% 빨라집니다.',
      modifiers: [] },
    { id: 'nd_docSkip', name: '물수제비 교리', unlockLevel: 15,
      description: '남은 무게 대신: 던진 적이 떨어진 자리에서 던진 방향으로 140만큼 한 번 더 튑니다. 두 번째로 떨어질 때도 70%의 피해를 줍니다. 멀리 던질수록 줄지어 선 적을 여럿 맞힙니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'nd_plumb',
      name: '추 파수꾼',
      description: '빛줄에 매단 무거운 추를 휘두르는 병사. 앞의 적을 한꺼번에 후려칩니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 415, armor: 3, moveSpeed: 62, attackDamage: 26, attackCooldown: 1.1, attackRange: 46, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: VOID, cleave: { radius: 50, arc: 70 } },
      visual: { hull: 'circle', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'nd_slinger',
      name: '낙하 사수',
      description: '머리 위로 떨어지는 돌을 붙들었다가 던지는 병사. 멀리서(225) 쏘고, 떨어진 곳 주변(34)을 함께 칩니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 100, ether: 12 },
      buildTime: 5.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 220, armor: 0, moveSpeed: 60, attackDamage: 34, attackCooldown: 1.45, attackRange: 225, sightRange: 300 },
      projectile: { style: 'shell', armorPierce: 2, speed: 480, color: VOID, splashRadius: 34 },
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'nd_spire',
      name: '거꾸로 선 탑',
      description: '뒤집힌 채 떠다니는 탑. 뾰족한 끝으로 땅을 찍고, 주변(110)의 적을 늘 20% 느리게 합니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 215, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1505, armor: 5, moveSpeed: 46, attackDamage: 78, attackCooldown: 1.8, attackRange: 60, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: VOID, cleave: { radius: 85, arc: 180 } },
      gravAura: { radius: 110, slow: 0.2 },
      visual: { hull: 'diamond', size: 14, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'nd_press',
      name: '짓누르기',
      description: '지정한 곳(반경 125)의 적에게 100 피해를 주고 3초 동안 45% 느리게 합니다. 공중에 뜬 적에게는 1.8배의 피해를 줍니다.',
      cooldown: 18,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 125 },
      effects: [{ kind: 'gravPress', radius: 125, damage: 100, slow: 0.45, duration: 3 }],
      fx: { shake: 0.06, particles: 'sparks', color: VOID },
      glyph: '⬇',
    },
    {
      id: 'nd_gather',
      name: '한데 모으기',
      description: '지정한 곳(반경 230)의 적에게 40 피해를 주고 1.2초 동안 가운데로 끌어당깁니다. 뭉친 적을 들어 올리면 더 무겁게 떨어집니다.',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 230 },
      effects: [{ kind: 'gravPull', radius: 230, damage: 40, duration: 1.2 }],
      fx: { shake: 0.03, particles: 'sparks', color: VOID },
      glyph: '◎',
    },
    {
      id: 'nd_float',
      name: '가벼운 몸',
      description: '지정한 곳(반경 180)의 아군이 6초 동안 이동 속도가 30% 빨라지고, 받는 피해가 20% 줄어듭니다.',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'gravLight', radius: 180, move: 0.3, guard: 0.2, duration: 6 }],
      fx: { shake: 0, particles: 'sparks', color: VOID },
      glyph: '⬆',
    },
  ],
  deputy: {
    passive: {
      id: 'nd_deputyLight',
      name: '가벼운 걸음',
      description: '나디르가 발밑의 무게를 조금 덜어 줍니다. 모든 병력의 이동 속도가 8% 빨라지고 공격력이 4% 늘어납니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.08 }, { stat: 'attackDamage', op: 'mul', value: 0.04 }],
    },
    skill: {
      id: 'nd_deputyPress',
      name: '짓누르기',
      description: '지정한 곳(반경 115)의 적에게 110 피해를 주고 3초 동안 45% 느리게 합니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 115 },
      effects: [{ kind: 'gravPress', radius: 115, damage: 110, slow: 0.45, duration: 3 }],
      fx: { shake: 0.06, particles: 'sparks', color: VOID },
      glyph: '⬇',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ndLead',
      name: '더 무거운 추',
      description: '나디르의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (나디르 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '⬇',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'nd_plumb' }, { type: 'unlockUnit', unitId: 'nd_slinger' }, { type: 'unlockSkill', skillId: 'nd_press' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['nd_plumb'] } }, label: '추 파수꾼 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'nd_spire' }, { type: 'unlockSkill', skillId: 'nd_gather' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'nd_float' },
      { type: 'skillTweak', skillId: 'nd_press', cooldownMul: 0.85, label: '짓누르기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['nd_slinger'] } }, label: '낙하 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['nd_spire'] } }, label: '거꾸로 선 탑 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'nd_gather', cooldownMul: 0.8, label: '한데 모으기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['nd_spire'] } }, label: '거꾸로 선 탑 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '나디르의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'nd_float', cooldownMul: 0.8, label: '가벼운 몸 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['nd_slinger'] } }, label: '낙하 사수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '나디르의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 나디르의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'nd_press', cooldownMul: 0.75, label: '[극의] 짓누르기 재사용 -25%' },
    ] },
  ],
};

export default commander;
