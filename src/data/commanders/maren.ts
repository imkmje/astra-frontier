import type { CommanderDef } from '../../engine/types';

/**
 * 마렌 — 서리족 다섯째 사령관 (4.74). 물을 다루는 발랄한 잠수 정찰대장.
 * 정체성: 얼음 밑 바다의 물길을 아는 사람. 다른 서리족이 버티고 얼린다면, 마렌은 "흐르고, 밀고, 빨리 친다".
 * 고유 장치 「물보라 샘」: 싸우는 곳에 샘을 터뜨려, 안의 내 병력은 빨라지고 안의 적은 몇 초마다 물보라에 맞아 밀려난다.
 * 궁극기 「격류」: 고른 곳에 큰 소용돌이가 7초 동안 돌며 적을 가운데로 끌어당겨 갈고, 끝에 물기둥이 솟아 사방으로 튕겨 낸다.
 * 약점: 병력이 가볍다(체력·장갑 낮음). 샘과 소용돌이로 적을 흔들어 놓고 빠르게 치는 판짜기가 필요하다.
 */
const MAR = { unitIds: ['mar_diver', 'mar_skiff', 'mar_spout', 'mar_serpent'] };
const WATER = '#38c8ff';
const FOAM = '#c8f4ff';

const commander: CommanderDef = {
  id: 'maren',
  name: '마렌',
  title: '빙해의 물길잡이',
  origin: '서리',
  description: '얼음 밑 바다를 헤엄쳐 다니던 서리족 잠수 정찰대장. 물보라 샘으로 병력을 빠르게 몰아치고, 소용돌이로 적을 한데 휘감습니다.',
  themeColor: WATER,
  order: 27,
  startingSquad: [{ unitId: 'mar_diver', count: 6 }],
  ultimate: {
    name: '격류',
    description: '고른 곳(반경 260)에 큰 물 소용돌이가 7초 동안 돕니다. 안의 적은 가운데로 끌려 들어가며 0.25초마다 피해 16(초당 64)을 받고 절반 속도로 느려집니다. 끝날 때 가운데서 물기둥이 솟아 주변(170)에 피해 260을 주고, 적을 바깥으로 튕겨 내 1.2초 동안 묶습니다. 보스는 끌려가지 않고 피해는 절반입니다.',
    targeting: { type: 'point', previewRadius: 260 },
    effects: [],
    special: { kind: 'maelstrom', radius: 260, duration: 7, interval: 0.25, damage: 16, pull: 70, slow: 0.5, burstRadius: 170, burstDamage: 260, throwDist: 70, stun: 1.2 },
    fx: { shake: 0.35, flash: false, particles: 'energy', color: WATER },
  },
  mechanic: {
    type: 'tideSpring',
    name: '물보라 샘',
    description: '충전이 차면 아군 곁(400 안)에 반경 190의 물보라 샘을 10초 동안 터뜨립니다. 안의 내 병력은 이동 속도가 25%, 공격 속도가 25% 빨라집니다. 안의 적은 25% 느려지고, 2.5초마다 물보라가 터져 피해 55를 받고 바깥으로 밀려납니다. 끝나야 다시 충전됩니다.',
    radius: 190,
    recharge: 20,
    duration: 10,
    maxDistance: 400,
    slow: 0.75,
    pulseEvery: 2.5,
    pulseDamage: 55,
    push: 34,
    allyModifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.25 }, { stat: 'attackCooldown', op: 'mul', value: -0.2 }],
  },
  passive: {
    id: 'mar_ripple',
    name: '물장구 박자',
    description: '마렌의 병력은 이동 속도가 12%, 공격 속도가 9% 빨라집니다. 신나게 몰아칩니다.',
    modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.12, filter: MAR }, { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: MAR }],
  },
  doctrines: [
    // 수정자는 물길의 샘 충전 느려짐뿐: 규칙은 엔진이 물보라 샘에 붙인다 (src/engine/marenDoc.ts)
    { id: 'mar_docCurrent', name: '맑은 샘 교리', unlockLevel: 6,
      description: '물장구 박자 대신: 물보라 샘의 물보라가 적을 치고 밀어내는 대신 안의 내 병력을 회복시킵니다(2.5초마다 최대 체력의 6%). 안의 적이 느려지고 내 병력이 빨라지는 것은 그대로입니다. 그 대신 물보라에 피해와 밀어내기가 없습니다. 샘을 쉼터 삼아 버티세요.',
      modifiers: [] },
    { id: 'mar_docTide', name: '소용돌이 교리', unlockLevel: 10,
      description: '물장구 박자 대신: 물보라가 적을 바깥으로 밀어내지 않고 가운데로 끌어당기며(45), 피해가 40% 큽니다(77). 그 대신 샘 안의 내 병력이 빨라지지 않습니다. 적을 한데 모아 물기둥 포격으로 쓸어 내세요.',
      modifiers: [] },
    { id: 'mar_docDeep', name: '물길 교리', unlockLevel: 15,
      description: '물장구 박자 대신: 마렌의 병력이 달려간 자리에 물길이 4초 남습니다. 물길 위의 마렌 병력은 이동 속도 +20%, 공격 속도 +14%, 물길에 들어선 적은 25% 느려집니다(하늘을 나는 적 제외). 그 대신 물보라 샘 충전이 절반 속도입니다. 멈추지 말고 휘저으며 싸우세요.',
      modifiers: [{ stat: 'mechCharge', op: 'mul', value: -0.5 }] },
  ],
  units: [
    {
      id: 'mar_diver',
      name: '물결 잠수병',
      description: '가벼운 잠수복에 물총 소총을 든 날랜 보병. 빠르게 뛰어들어 연달아 쏩니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 50, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 280, armor: 2, moveSpeed: 76, attackDamage: 13, attackCooldown: 0.55, attackRange: 150, sightRange: 230 },
      projectile: { style: 'tracer', speed: 760, color: WATER, trailLength: 10, splashRadius: 0 },
      visual: { hull: 'circle', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'mar_skiff',
      name: '물살 호버정',
      description: '물 위를 미끄러지듯 달리는 날쌘 호버정. 물대포로 뭉친 적을 함께 적십니다.',
      side: 'player',
      tags: ['vehicle', 'light'],
      cost: { alloy: 110, ether: 10 },
      buildTime: 7,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 675, armor: 2, moveSpeed: 92, attackDamage: 25, attackCooldown: 1.0, attackRange: 180, sightRange: 260 },
      projectile: { style: 'tracer', speed: 640, color: FOAM, trailLength: 14, splashRadius: 30 },
      visual: { hull: 'triangle', size: 13, turret: { length: 12, width: 4 }, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'mar_spout',
      name: '물기둥 포격기',
      description: '등에 진 수압포로 물 폭탄을 높이 쏘아 올리는 보행 포격기. 멀리서 넓게 칩니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 165, ether: 25 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 900, armor: 2, moveSpeed: 50, attackDamage: 52, attackCooldown: 2.0, attackRange: 300, sightRange: 320 },
      projectile: { style: 'grenade', speed: 480, color: WATER, trailLength: 12, splashRadius: 55 },
      visual: { hull: 'square', size: 14, turret: { length: 10, width: 6 }, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'mar_serpent',
      name: '수룡 기갑',
      description: '긴 몸을 물결처럼 꿈틀대며 나아가는 거대한 수룡형 기갑. 고압 물줄기로 꿰뚫고, 주변 아군의 공격 박자를 높입니다. 동시에 1기만 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 270, ether: 50 },
      buildTime: 15,
      unlockLevel: 4,
      deployMode: 'factory',
      maxActive: 1,
      aura: { id: 'mar_serpentAura', radius: 200, modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.12 }] },
      stats: { maxHp: 2810, armor: 4, moveSpeed: 46, attackDamage: 70, attackCooldown: 1.6, attackRange: 260, sightRange: 320 },
      projectile: { style: 'rail', speed: 0, color: FOAM, trailLength: 0, splashRadius: 0, linger: 0.3, beamWidth: 2 },
      visual: { hull: 'hexagon', size: 22, turret: { length: 16, width: 5 }, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'mar_jet',
      name: '물대포',
      description: '고른 방향으로 굵은 물줄기를 1초 동안 뿜어, 줄 위의 적에게 초당 피해 130을 줍니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'line', width: 60, length: 360 },
      effects: [{ kind: 'beam', width: 60, length: 360, damagePerSecond: 130, duration: 1 }],
      fx: { shake: 0.1, particles: 'energy', color: WATER },
      glyph: '≋',
    },
    {
      id: 'mar_bubble',
      name: '물방울 방패',
      description: '지정 구역(170) 안의 내 병력이 물방울 막에 싸여 6초 동안 받는 피해가 30% 줄고 이동 속도가 15% 빨라집니다.',
      cooldown: 34,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'buff', duration: 6, radius: 170, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.3 }, { stat: 'moveSpeed', op: 'mul', value: 0.15 }] }],
      fx: { shake: 0, particles: 'energy', color: FOAM },
      glyph: '◎',
    },
    {
      id: 'mar_wave',
      name: '큰 물결',
      description: '지정한 곳에 물결이 덮쳐 주변(150)에 피해 70, 적을 멀리 밀어내고 1초 묶습니다. 젖은 적은 4초 동안 40% 느려집니다.',
      cooldown: 45,
      etherCost: 40,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [
        { kind: 'damageArea', radius: 150, damage: 70, delay: 0.25 },
        { kind: 'shove', radius: 150, distance: 80, stun: 1, delay: 0.25 },
        { kind: 'zone', radius: 150, duration: 4, tickInterval: 1, damagePerTick: 0, slow: 0.6 },
      ],
      fx: { shake: 0.25, particles: 'energy', color: WATER },
      glyph: '∿',
    },
  ],
  deputy: {
    passive: {
      id: 'mar_deputyRipple',
      name: '옅은 물장구',
      description: '모든 아군 병력의 이동 속도가 6% 빨라지고, 초당 최대 체력의 0.3%를 회복합니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'regen', op: 'add', value: 0.003 }],
    },
    skill: {
      id: 'mar_deputyJet',
      name: '물대포',
      description: '고른 방향으로 물줄기를 1초 동안 뿜어, 줄 위의 적에게 초당 피해 100을 줍니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'line', width: 55, length: 320 },
      effects: [{ kind: 'beam', width: 55, length: 320, damagePerSecond: 100, duration: 1 }],
      fx: { shake: 0.1, particles: 'energy', color: WATER },
      glyph: '≋',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_marCurrent',
      name: '빠른 물살',
      description: '마렌의 병력 공격 속도가 단계마다 6% 빨라집니다. (마렌 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 140, ether: 10 }, { alloy: 240, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackCooldown', op: 'mul', value: -0.06, filter: MAR }],
      glyph: '≋',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'mar_diver' }, { type: 'unlockSkill', skillId: 'mar_jet' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'mar_skiff' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'mar_spout' }, { type: 'unlockSkill', skillId: 'mar_bubble' },
    ] },
    { level: 4, perks: [
      { type: 'unlockUnit', unitId: 'mar_serpent' }, { type: 'unlockSkill', skillId: 'mar_wave' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MAR }, label: '마렌의 병력 장갑 +1' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['mar_diver'] } }, label: '물결 잠수병 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['mar_skiff'] } }, label: '물살 호버정 공격력 +10%' },
      { type: 'skillTweak', skillId: 'mar_jet', cooldownMul: 0.85, label: '물대포 재사용 -15%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['mar_serpent'] } }, label: '수룡 기갑 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'mar_wave', effectScale: 1.2, label: '큰 물결 피해 +20%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.05 }, label: '모든 아군 이동 속도 +5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: MAR }, label: '마렌의 병력 최대 체력 +10%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: MAR }, label: '[극의] 마렌의 병력 공격력 +8%' },
      { type: 'skillTweak', skillId: 'mar_bubble', cooldownMul: 0.75, label: '[극의] 물방울 방패 재사용 -25%' },
    ] },
  ],
};

export default commander;
