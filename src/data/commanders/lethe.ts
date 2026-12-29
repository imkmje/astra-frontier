import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 레테 — 잔향 기원 여섯 번째 사령관 (5.104). 칭호 「꿈지기」. 영웅형이 아닌 일반형.
 * 정체성: 무너진 개척지 병동의 밤을 지키던 간병인. 재앙이 덮치던 밤에도 자장가를 멈추지 않았다.
 *   아주 다정하고 낮은 목소리의 해요체. "쉬이… 눈만 감으면 돼요."
 *  - 고유 장치 「자장가」: 누른 자리에 자장가가 흐르고, 그 안에 머문 적이 잠든다. (규칙은 engine/dreams.ts)
 *  - 패시브 「이어진 꿈」: 잠든 적 하나를 때리면 잠든 적 모두가 함께 아프다.
 *  - 궁극기 「아무도 깨지 않는 밤」: 넓은 곳에 밤이 내려 모두 잠든다.
 * 병력은 병동에 남은 넋들: 등불지기 · 실 잣는 이 · 요람지기.
 */
const IDS = ['lt_lantern', 'lt_spinner', 'lt_cradle'];
const MINE: UnitFilter = { unitIds: IDS };
const MOON = '#b8c4ff';

const commander: CommanderDef = {
  id: 'lethe',
  name: '레테',
  title: '꿈지기',
  origin: '잔향',
  description: '“쉬이… 눈만 감으면 돼요. 나머지는 제가 할게요.” 무너진 개척지 병동의 밤을 지키던 간병인의 넋. 자장가로 적을 재웁니다. 잠든 적들은 꿈이 이어져 있어서, 하나를 때리면 모두가 아파합니다. 다만 너무 세게 맞은 적은 깨어나므로, 누구를 깨우고 누구를 재워 둘지 골라야 합니다.',
  themeColor: MOON,
  order: 54,
  startingSquad: [{ unitId: 'lt_lantern', count: 3 }, { unitId: 'lt_spinner', count: 2 }],
  ultimate: {
    name: '아무도 깨지 않는 밤',
    description: '누른 곳 주변(360)에 9초 동안 밤이 내립니다. 밤 안의 적은 곧바로 잠들고, 맞아도 깨지 않습니다. 잠든 적들은 1초마다 45 피해를 입고, 하나가 맞으면 다른 적도 그 피해의 45%를 함께 입습니다. 밤이 끝나는 순간 남은 적은 180 피해를 입고 깨어납니다. 보스는 잠드는 대신 느려지고, 밤이 주는 피해를 절반만 받습니다.',
    targeting: { type: 'point', previewRadius: 360 },
    effects: [],
    special: { kind: 'longNight', duration: 9, reach: 360, echo: 0.45, damage: 45, dawn: 180, bossMul: 0.5 },
    fx: { shake: 0.1, flash: false, particles: 'sparks', color: MOON },
  },
  mechanic: {
    type: 'lullaby',
    name: '자장가',
    description: '자장가는 16초마다 1회씩 충전되며, 최대 2회까지 쌓입니다. 버튼을 누른 뒤 내 병력 곁(420 안)을 누르면 그 자리(반경 160)에 5초 동안 자장가가 흐릅니다. 그 안에 1초 동안 머문 적은 6초 동안 잠들어 움직이지도 쏘지도 못합니다. 잠든 적은 직접 받은 피해가 최대 체력의 30%에 이르면 깨어나고, 깬 뒤 4초 동안은 다시 잠들지 않습니다. 보스와 길을 따라 달리는 적은 잠드는 대신 절반으로 느려집니다.',
    recharge: 16, maxCharges: 2, maxDistance: 420, radius: 160, song: 5, sleep: 6,
  },
  passive: {
    id: 'lt_linkedDream',
    name: '이어진 꿈',
    description: '잠든 적들은 같은 꿈을 꿉니다. 잠든 적 하나가 맞으면, 가까이에 잠든 다른 적도 최대 8기까지 그 피해의 35%를 함께 받습니다(보스는 절반). 이렇게 입은 피해로는 깨지 않습니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 잠의 규칙이 바뀐다 (규칙은 engine/dreams.ts, id 로 갈라 넣는다)
    { id: 'lt_docDeep', name: '깊은 잠 교리', unlockLevel: 6,
      description: '이어진 꿈 대신: 잠든 적은 아무리 맞아도 깨지 않고, 잠든 동안 받는 피해가 25% 늘어납니다. 한 놈씩 마음 놓고 때릴 수 있습니다. 그 대신 피해가 다른 적에게 이어지지 않습니다.',
      modifiers: [] },
    { id: 'lt_docSpread', name: '옮는 잠 교리', unlockLevel: 10,
      description: '이어진 꿈 대신: 잠든 적이 쓰러지면 주변(210)의 깨어 있는 적 2기가 4초 동안 잠듭니다. 잠든 적을 빨리 쓰러뜨리면 잠이 계속 번집니다. 그 대신 피해가 다른 적에게 이어지지 않습니다.',
      modifiers: [] },
    { id: 'lt_docMare', name: '가위눌림 교리', unlockLevel: 15,
      description: '이어진 꿈 대신: 잠든 적은 깨어나는 순간 최대 체력의 14%(최대 320, 보스는 절반)를 잃고 2.5초 동안 겁에 질려 달아납니다. 일부러 깨워도 됩니다. 그 대신 피해가 다른 적에게 이어지지 않습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'lt_lantern',
      name: '등불지기',
      description: '병동 복도를 돌던 야간 당직의 넋. 긴 장대 끝의 등불을 휘둘러 앞의 적을 막아섭니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 85, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 355, armor: 2, moveSpeed: 62, attackDamage: 18, attackCooldown: 0.95, attackRange: 45, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: MOON, cleave: { radius: 45, arc: 60 } },
      visual: { hull: 'circle', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'lt_spinner',
      name: '실 잣는 이',
      description: '물레에서 달빛 같은 실을 뽑아 던지는 넋. 멀리서(230) 쏘고, 잠든 적에게는 피해가 30% 늘어납니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 95, ether: 12 },
      buildTime: 5.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 180, armor: 0, moveSpeed: 62, attackDamage: 25, attackCooldown: 1.15, attackRange: 230, sightRange: 300 },
      projectile: { style: 'tracer', armorPierce: 2, speed: 700, color: MOON, trailLength: 20 },
      dreamBonus: 0.3,
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'lt_cradle',
      name: '요람지기',
      description: '가슴에 초승달 요람을 품은 커다란 넋. 요람을 흔들어 달빛 덩이를 던지고, 6초마다 곁(170)의 깨어 있는 적 1기를 3초 동안 재웁니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 210, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1130, armor: 3, moveSpeed: 50, attackDamage: 50, attackCooldown: 1.7, attackRange: 150, sightRange: 280 },
      projectile: { style: 'shell', speed: 420, color: MOON, splashRadius: 55 },
      cradle: { radius: 170, every: 6, sleep: 3 },
      visual: { hull: 'diamond', size: 14, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'lt_whisper',
      name: '속삭임',
      description: '지정한 곳(반경 120)의 적에게 90 피해를 주고 3초 동안 재웁니다. 보스는 잠드는 대신 느려집니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'whisper', radius: 120, damage: 90, sleep: 3 }],
      fx: { shake: 0.02, particles: 'sparks', color: MOON },
      glyph: '☾',
    },
    {
      id: 'lt_tear',
      name: '꿈 찢기',
      description: '잠든 적 모두가 어디에 있든 150 피해를 입습니다. 이 피해로는 깨지 않습니다. 잠든 적이 없으면 쓸 수 없습니다.',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'tearDreams', damage: 150 }],
      fx: { shake: 0.05, particles: 'sparks', color: MOON },
      glyph: '⚡',
    },
    {
      id: 'lt_rest',
      name: '단잠',
      description: '지정한 곳(반경 170)의 아군이 최대 체력의 12%를 회복합니다. 전장에 잠든 적이 있으면 1기마다 2%씩 더 회복합니다(8기까지).',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'sweetRest', radius: 170, heal: 0.12, perDream: 0.02, maxDreams: 8 }],
      fx: { shake: 0, particles: 'sparks', color: MOON },
      glyph: '♡',
    },
  ],
  deputy: {
    passive: {
      id: 'lt_deputyRest',
      name: '푹 쉰 병사들',
      description: '레테가 밤마다 막사를 돌며 이불을 덮어 줍니다. 모든 병력이 초당 최대 체력의 0.3%를 회복하고, 초당 1씩 회복되는 보호막 10을 얻습니다.',
      modifiers: [{ stat: 'regen', op: 'add', value: 0.003 }, { stat: 'maxShield', op: 'add', value: 10 }, { stat: 'shieldRegen', op: 'add', value: 1 }],
    },
    skill: {
      id: 'lt_deputyWhisper',
      name: '속삭임',
      description: '지정한 곳(반경 110)의 적에게 80 피해를 주고 2.5초 동안 재웁니다. 보스는 잠드는 대신 느려집니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'whisper', radius: 110, damage: 80, sleep: 2.5 }],
      fx: { shake: 0.02, particles: 'sparks', color: MOON },
      glyph: '☾',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ltQuilt',
      name: '겹겹이 누빈 이불',
      description: '레테의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (레테 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '☾',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'lt_lantern' }, { type: 'unlockUnit', unitId: 'lt_spinner' }, { type: 'unlockSkill', skillId: 'lt_whisper' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['lt_lantern'] } }, label: '등불지기 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'lt_cradle' }, { type: 'unlockSkill', skillId: 'lt_tear' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'lt_rest' },
      { type: 'skillTweak', skillId: 'lt_whisper', cooldownMul: 0.85, label: '속삭임 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['lt_spinner'] } }, label: '실 잣는 이 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['lt_cradle'] } }, label: '요람지기 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'lt_tear', cooldownMul: 0.8, label: '꿈 찢기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['lt_cradle'] } }, label: '요람지기 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '레테의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'lt_rest', cooldownMul: 0.8, label: '단잠 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['lt_spinner'] } }, label: '실 잣는 이 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '레테의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 레테의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'lt_whisper', cooldownMul: 0.75, label: '[극의] 속삭임 재사용 -25%' },
    ] },
  ],
};

export default commander;
