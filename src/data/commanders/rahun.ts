import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 라훈 — 폭풍 기원의 영웅형 사령관 (5.192). 칭호 「멈추지 않는 창」.
 * 정체성: 배와 배 사이를 뛰어다니며 소식을 나르던 젊은 전령. 성급하고 유쾌하며, 가만히 있지 못한다. 짧은 해요체에 감탄이 많다.
 *   "소식이요! 아, 싸움 중이었어요?"
 *  - 고유 장치 「질주」: 적 사이를 저절로 내달리며 스친 적마다 번개. 다시 누르면 멈추며 벼락을 터뜨린다. (규칙은 engine/dash.ts)
 *  - 패시브 「달리는 기세」: 움직인 만큼 세지고, 멈추면 식는다.
 *  - 궁극기 「벼락이 되어」: 적 사이를 열두 번 가로지른다.
 * 병력은 전령대: 가벼운 창병 · 투창 전령 · 신호 연.
 */
const HERO = 'rh_hero';
const IDS = ['rh_runner', 'rh_thrower', 'rh_kite'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const VOLT = '#8fd8ff';

const commander: CommanderDef = {
  id: 'rahun',
  name: '라훈',
  title: '멈추지 않는 창',
  origin: '폭풍',
  description: '“소식이요! 아, 싸움 중이었어요?” 배와 배 사이를 밧줄 하나로 뛰어다니던 젊은 전령. 적 사이를 내달리며 스친 적마다 번개를 튀기고, 멈춰 서는 순간 모은 번개를 벼락으로 터뜨립니다.',
  themeColor: '#5fc8ff',
  order: 66,
  startingSquad: [{ unitId: 'rh_runner', count: 3 }, { unitId: 'rh_thrower', count: 1 }],
  hero: {
    callName: '라훈',
    unit: {
      id: HERO,
      name: '전령 라훈',
      description: '구리 날을 단 긴 창을 든 날랜 전령. 이동 속도가 빠르고 창을 짧은 간격으로 찌릅니다. 몸이 가벼워 오래 맞서 싸우지는 못합니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1420, armor: 4, moveSpeed: 98, attackDamage: 34, attackCooldown: 0.78, attackRange: 70, sightRange: 330 },
      projectile: { style: 'tracer', speed: 0, color: VOLT, cleave: { radius: 84, arc: 40 } },
      visual: { hull: 'circle', size: 10, locomotion: 'legs' },
      role: 'front',
    },
    respawnSec: 36,
    castRange: 420,
    rankKills: [5, 11, 20, 33, 50],
    perRank: [{ stat: 'attackDamage', op: 'mul', value: 0.07 }, { stat: 'maxHp', op: 'mul', value: 0.06 }],
    evolve: [
      { atTier: 2, name: '닳은 신발', description: '이동 속도가 10% 빨라지고 공격 간격이 10% 짧아집니다.',
        modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.1 }, { stat: 'attackCooldown', op: 'mul', value: -0.1 }] },
      { atTier: 3, name: '가장 빠른 소식', description: '공격력이 15% 늘고 받는 피해가 10% 줄어듭니다.',
        modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.15 }, { stat: 'damageTaken', op: 'mul', value: -0.1 }] },
    ],
    lines: {
      boss: {
        default: '와, 크다! 한 바퀴 도는 데 얼마나 걸리려나.',
        en_bossTrain: '저도 달리기라면 자신 있어요. 기차랑은 처음이지만!',
        en_juggernaut: '느리네요! 뒤로 돌아갈게요!',
        en_hiveMother: '안에 뭐가 저렇게 많아요? 다 받아 볼 사람 있나요?',
        en_archon: '눈부셔! 눈 감고 뛸게요!',
        en_abyss: '그쪽 앞으로 온 소식은 없네요. 돌아가세요!',
        en_cradle: '쉿. 살살 달릴게요. 아마도요.',
        en_agwi: '배고프면 말을 하지! 아니, 저 말고요!',
      },
      tier: ['다리가 이제 풀렸어요!', '바람이 저를 못 따라와요!', '지금이라면 하늘 끝까지도 다녀오겠는데요?'],
    },
  },
  ultimate: {
    name: '벼락이 되어',
    description: '라훈이 벼락이 되어 누른 곳 주변(360)의 적 사이를 0.16초마다 한 번씩, 열두 번 가로지릅니다. 지나간 길(폭 70)의 적은 그때마다 110 피해를 받고 0.4초 동안 기절합니다(보스는 느려지기만 합니다). 끝나면 누른 곳에 내려서며 주변(170)에 260 피해를 줍니다. 그동안 라훈은 피해를 받지 않습니다.',
    targeting: { type: 'point', previewRadius: 360, fixed: true },
    effects: [],
    special: { kind: 'twelveCross', count: 12, every: 0.16, radius: 360, width: 70, damage: 110, stun: 0.4, end: 260, endRadius: 170 },
    fx: { shake: 0.1, flash: false, particles: 'sparks', color: VOLT },
  },
  mechanic: {
    type: 'boltDash',
    name: '질주',
    description: '18초마다 충전됩니다. 누르면 라훈이 8초 동안 가까운 적 사이를 자동으로 내달리며, 스친 적마다 42 피해를 줍니다(보스는 60%). 달리는 동안 바위를 뛰어넘고, 받는 피해가 50% 줄며, 느려지지 않습니다. 달리는 중에 다시 누르면 그 자리에 멈추면서 주변(150)에 벼락을 터뜨립니다. 벼락 피해는 60에 스친 횟수마다 10씩 더해지고(최대 스무 번), 맞은 적은 0.8초 동안 기절합니다. 시간이 다 되면 자동으로 터집니다.',
    recharge: 18, duration: 8, speed: 430, graze: 42, stopRadius: 150, stopBase: 60, stopPer: 10, stopMax: 20, stopStun: 0.8,
  },
  passive: {
    id: 'rh_pace',
    name: '달리는 기세',
    description: '라훈이 90만큼 움직일 때마다 기세가 하나 오릅니다(최대 10). 기세 하나마다 라훈의 공격력이 3% 오르고 받는 피해가 1.5% 줄어듭니다. 4초 넘게 제자리에 서 있으면 1초에 하나씩 사라집니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 질주의 규칙이 바뀐다 (규칙은 engine/dash.ts, id 로 갈라 넣는다)
    { id: 'rh_docLong', name: '긴 질주 교리', unlockLevel: 6,
      description: '달리는 기세 대신: 질주가 13초로 길어집니다. 그 대신 스친 적에게 주는 피해가 15% 줄어듭니다. 넓은 전장에서 오래 휘저을 때 고르세요.',
      modifiers: [] },
    { id: 'rh_docLand', name: '벼락 착지 교리', unlockLevel: 10,
      description: '달리는 기세 대신: 질주가 5초로 짧아지는 대신, 멈출 때 터지는 벼락의 피해가 90%, 범위가 35% 늘고 1.4초 동안 기절시킵니다. 한 번에 몰아치고 싶을 때 고르세요.',
      modifiers: [] },
    { id: 'rh_docPack', name: '함께 달리기 교리', unlockLevel: 15,
      description: '달리는 기세 대신: 질주하는 라훈 가까이(200)에 있던 아군은 4초 동안 이동 속도가 30%, 공격 속도가 20% 빨라집니다. 병력이 많을 때 고르세요.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'rh_runner',
      name: '가벼운 창병',
      description: '짧은 창과 작은 구리 방패를 들고 뛰는 병사. 발이 빨라 전기가 금세 쌓입니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 4.4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 385, armor: 2, moveSpeed: 82, attackDamage: 20, attackCooldown: 0.9, attackRange: 50, sightRange: 270 },
      projectile: { style: 'tracer', speed: 0, color: VOLT },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'rh_thrower',
      name: '투창 전령',
      description: '등에 진 창을 하나씩 뽑아 던집니다. 사거리 215, 장갑을 뚫습니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 95, ether: 8 },
      buildTime: 5.2,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 215, armor: 0, moveSpeed: 74, attackDamage: 37, attackCooldown: 1.35, attackRange: 215, sightRange: 300 },
      projectile: { style: 'shell', speed: 620, color: VOLT, armorPierce: 5 },
      visual: { hull: 'chevron', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'rh_kite',
      name: '신호 연',
      description: '돛천으로 만든 큰 연에 전령 한 사람이 매달려 납니다. 하늘에서 번개 줄기를 내려 쏩니다. 지형을 넘어 다닙니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['air', 'light'],
      cost: { alloy: 165, ether: 35 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 400, armor: 1, moveSpeed: 104, attackDamage: 44, attackCooldown: 1.15, attackRange: 180, sightRange: 350 },
      projectile: { style: 'beam', speed: 0, color: VOLT },
      visual: { hull: 'chevron', size: 12, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'rh_javelin',
      name: '투창',
      description: '라훈이 누른 쪽으로 번개를 실은 창을 던집니다. 창은 곧게(길이 460, 폭 50) 날아가며 줄지어 선 적을 모두 꿰뚫어 150 피해를 주고 2초 동안 30% 느리게 합니다. 적을 맞히면 라훈의 전기가 바로 가득 찹니다.',
      cooldown: 13,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'line', width: 50, length: 460 },
      fromHero: true,
      effects: [{ kind: 'javelin', length: 460, width: 50, damage: 150, slow: 0.3, sec: 2 }],
      fx: { shake: 0, particles: 'sparks', color: VOLT },
      glyph: '↗',
    },
    {
      id: 'rh_step',
      name: '번개 걸음',
      description: '라훈이 누른 곳(420 안)까지 순식간에 달려가며 길(폭 56) 위의 적에게 90 피해를 줍니다. 지나온 길에는 4초 동안 번개가 남아, 닿은 적에게 초당 30 피해를 주고 25% 느리게 합니다. 질주하는 중에도 쓸 수 있습니다.',
      cooldown: 14,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 60, fixed: true },
      effects: [{ kind: 'boltStep', reach: 420, width: 56, damage: 90, duration: 4, dps: 30, slow: 0.25 }],
      fx: { shake: 0, particles: 'sparks', color: VOLT },
      glyph: '⚡',
    },
    {
      id: 'rh_news',
      name: '소식이요!',
      description: '라훈 주변(230)의 아군이 6초 동안 이동 속도가 30%, 공격 속도가 20% 빨라지고, 병력의 전기가 가득 찹니다. 질주가 25% 충전됩니다(질주하는 중에는 충전되지 않습니다).',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'global' },
      fromHero: true,
      effects: [{ kind: 'goodNews', radius: 230, speed: 0.3, haste: 0.2, duration: 6, charge: 0.25 }],
      fx: { shake: 0, particles: 'energy', color: '#ffd9a0' },
      glyph: '♪',
    },
  ],
  deputy: {
    passive: {
      id: 'rh_deputyLegs',
      name: '발 빠른 전령',
      description: '모든 병력의 이동 속도가 6%, 공격 속도가 5% 빨라집니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'attackCooldown', op: 'mul', value: -0.05 }],
    },
    skill: {
      id: 'rh_deputyJavelin',
      name: '투창',
      description: '가까운 병력 쪽에서 누른 곳으로 번개를 실은 창이 날아갑니다. 누른 곳을 지나는 길(길이 420, 폭 50)의 적은 130 피해를 받고 2초 동안 30% 느려집니다.',
      cooldown: 28,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 80 },
      effects: [{ kind: 'javelin', length: 420, width: 50, damage: 130, slow: 0.3, sec: 2, drop: true }],
      fx: { shake: 0, particles: 'sparks', color: VOLT },
      glyph: '↗',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_rhSole',
      name: '구리 밑창',
      description: '라훈의 공격력이 랭크마다 10%, 이동 속도가 6% 늘어납니다. (라훈 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: ME }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'rh_runner' }, { type: 'unlockUnit', unitId: 'rh_thrower' }, { type: 'unlockSkill', skillId: 'rh_javelin' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '라훈 최대 체력 +8%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'rh_kite' }, { type: 'unlockSkill', skillId: 'rh_step' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'rh_news' },
      { type: 'skillTweak', skillId: 'rh_javelin', effectScale: 1.2, label: '투창 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: ME }, label: '라훈 최대 체력 +10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '라훈 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['rh_thrower'] } }, label: '투창 전령 사거리 +8%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '라훈 공격력 +8%' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'rh_step', cooldownMul: 0.8, label: '번개 걸음 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '라훈 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['rh_kite'] } }, label: '신호 연 공격력 +10%' },
      { type: 'skillTweak', skillId: 'rh_javelin', cooldownMul: 0.8, label: '투창 재사용 -20%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['rh_runner', 'rh_thrower'] } }, label: '가벼운 창병·투창 전령 공격력 +10%' },
      { type: 'skillTweak', skillId: 'rh_news', cooldownMul: 0.8, label: '소식이요! 재사용 -20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 라훈 최대 체력 +12%' },
      { type: 'skillTweak', skillId: 'rh_step', cooldownMul: 0.75, label: '[극의] 번개 걸음 재사용 -25%' },
    ] },
  ],
};

export default commander;
