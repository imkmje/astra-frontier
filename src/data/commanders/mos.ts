import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 모스 — 파수 기원의 영웅형 사령관 (5.195). 칭호 「자리를 바꾸는 방패」.
 * 정체성: 고원 성소의 가장 바깥 문을 지키던 커다란 파수꾼. 말이 거의 없고 다정하다. 한두 마디로 끝내며, 다친 이 앞에 말없이 와서 선다.
 *   "비켜. ……아니, 네가. 내가 설게."
 *  - 고유 장치 「자리 바꾸기」: 누른 아군과 자리를 맞바꾸고, 도착한 둘레의 적을 기절시킨다. (규칙은 engine/swap.ts)
 *  - 패시브 「앞에 선 이」: 둘레의 아군이 받는 피해 일부를 대신 받는다.
 *  - 궁극기 「모두의 앞에」: 잠깐 동안 모든 아군의 피해를 대신 받고, 끝날 때 적에게 돌려준다.
 * 병력은 모스를 따라온 작은 파수꾼들: 작은 파수꾼 · 돌팔매꾼 · 등불 파수꾼.
 */
const HERO = 'ms_hero';
const IDS = ['ms_small', 'ms_slinger', 'ms_lamp'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const GOLD = '#ffd27a';

const commander: CommanderDef = {
  id: 'mos',
  name: '모스',
  title: '자리를 바꾸는 방패',
  origin: '파수',
  description: '“비켜. ……아니, 네가. 내가 설게.” 고원 성소의 가장 바깥 문을 지키던 커다란 파수꾼. 위험한 아군과 자리를 맞바꾸고, 곁의 아군이 맞을 것을 대신 맞습니다.',
  themeColor: '#8fc8c0',
  order: 69,
  startingSquad: [{ unitId: 'ms_small', count: 4 }, { unitId: 'ms_slinger', count: 1 }],
  hero: {
    callName: '모스',
    unit: {
      id: HERO,
      name: '바깥문 모스',
      description: '문짝 하나를 통째로 방패로 든 커다란 파수꾼. 걸음은 느리지만 몹시 튼튼합니다. 주먹과 문짝으로 앞의 적을 한꺼번에 밀쳐 때립니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['infantry', 'heavy'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 2700, armor: 7, moveSpeed: 58, attackDamage: 44, attackCooldown: 1.4, attackRange: 50, sightRange: 320 },
      projectile: { style: 'shell', speed: 0, color: GOLD, cleave: { radius: 78, arc: 60 } },
      visual: { hull: 'circle', size: 13, locomotion: 'legs' },
      role: 'front',
    },
    respawnSec: 40,
    castRange: 420,
    rankKills: [5, 11, 20, 33, 50],
    perRank: [{ stat: 'attackDamage', op: 'mul', value: 0.06 }, { stat: 'maxHp', op: 'mul', value: 0.07 }],
    evolve: [
      { atTier: 2, name: '덧댄 문짝', description: '최대 체력이 12% 늘고 받는 피해가 8% 줄어듭니다.',
        modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.12 }, { stat: 'damageTaken', op: 'mul', value: -0.08 }] },
      { atTier: 3, name: '마지막 바깥문', description: '공격력이 20% 늘고 받는 피해가 10% 줄어듭니다.',
        modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.2 }, { stat: 'damageTaken', op: 'mul', value: -0.1 }] },
    ],
    lines: {
      boss: {
        default: '……크다. 뒤로 와.',
        en_bossTrain: '세울게.',
        en_juggernaut: '무거운 발. 나도 그래.',
        en_hiveMother: '새끼가 많네. ……못 지나가.',
        en_archon: '눈 감아. 내가 볼게.',
        en_abyss: '여기까지야.',
        en_cradle: '……자게 두자. 조용히.',
        en_agwi: '배고프구나. 그래도 안 돼.',
      },
      tier: ['……괜찮아. 아직 멀쩡해.', '더 뒤에 와도 돼.', '이제 아무도 안 다쳐.'],
    },
  },
  ultimate: {
    name: '모두의 앞에',
    description: '모스가 체력을 40% 회복하고, 10초 동안 전장의 모든 아군이 받을 피해를 대신 받습니다. 실제로 입는 것은 그 절반이고, 그동안 모스는 쓰러지지 않습니다. 끝나는 순간 대신 받은 피해의 60%를 주변(300)의 적에게 돌려주고 1초 동안 기절시킵니다(적어도 200, 한 기에 700까지, 보스는 1600까지). 그 뒤 3초 동안 모스가 받는 피해는 30% 줄어듭니다. 건물이 받는 피해는 대신 받지 못합니다.',
    targeting: { type: 'global' },
    atHero: true,
    effects: [],
    special: { kind: 'beforeAll', duration: 10, heal: 0.4, take: 0.5, give: 0.6, min: 200, radius: 300 },
    fx: { shake: 0.1, flash: false, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'placeSwap',
    name: '자리 바꾸기',
    description: '11초마다 충전됩니다. 버튼을 누른 뒤 아군 하나를 누르면, 거리에 상관없이 모스와 그 아군이 자리를 맞바꿉니다. 모스가 도착한 자리 주변(130)의 적은 60 피해를 받고 1.5초 동안 기절합니다(보스는 느려지기만 합니다). 빠져나온 아군은 체력을 25% 회복하고, 모스는 3초 동안 받는 피해가 30% 줄어듭니다.',
    recharge: 11, pickRadius: 70, radius: 130, damage: 60, stun: 1.5, heal: 0.25,
  },
  passive: {
    id: 'ms_stand',
    name: '앞에 선 이',
    description: '모스 주변(170)의 아군이 받는 피해의 30%를 모스가 대신 받습니다. 모스가 실제로 입는 것은 그 가운데 60%뿐입니다. 모스의 체력이 15% 아래로 떨어지면 잠시 멈춥니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 자리 바꾸기의 규칙이 바뀐다 (규칙은 engine/swap.ts, id 로 갈라 넣는다)
    { id: 'ms_docBack', name: '돌아오는 걸음 교리', unlockLevel: 6,
      description: '앞에 선 이 대신: 자리를 바꾸고 4초 뒤, 모스가 원래 있던 자리로 돌아오며 그 주변의 적도 한 번 더 기절시킵니다. 두 곳을 번갈아 지킬 때 고르세요.',
      modifiers: [] },
    { id: 'ms_docTwo', name: '두 번 바꾸기 교리', unlockLevel: 10,
      description: '앞에 선 이 대신: 자리 바꾸기를 두 번까지 모아 둘 수 있습니다. 여러 아군이 한꺼번에 위험해질 때 고르세요.',
      modifiers: [] },
    { id: 'ms_docHeavy', name: '무거운 발 교리', unlockLevel: 15,
      description: '앞에 선 이 대신: 모스가 도착할 때 주는 피해가 세 배, 범위가 35% 늘고, 맞은 적은 3초 동안 모스만 공격합니다. 적 한가운데로 뛰어들고 싶을 때 고르세요.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'ms_small',
      name: '작은 파수꾼',
      description: '모스의 무릎까지 오는 작은 돌 병사. 값이 싸고 빨리 나옵니다. 여럿이 붙어 서면 단단해집니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 3.2,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 285, armor: 2, moveSpeed: 66, attackDamage: 14, attackCooldown: 0.9, attackRange: 36, sightRange: 250 },
      projectile: { style: 'shell', speed: 0, color: GOLD },
      visual: { hull: 'circle', size: 7, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'ms_slinger',
      name: '돌팔매꾼',
      description: '줄에 돌을 걸어 빙빙 돌리다 던집니다. 사거리 210, 떨어진 자리 주변(34)의 적도 함께 다칩니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 90, ether: 6 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 210, armor: 1, moveSpeed: 62, attackDamage: 30, attackCooldown: 1.35, attackRange: 210, sightRange: 290 },
      projectile: { style: 'shell', speed: 420, color: '#d8cfb8', splashRadius: 34, arc: true },
      visual: { hull: 'chevron', size: 7, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'ms_lamp',
      name: '등불 파수꾼',
      description: '장대 끝에 금빛 등을 달고 다니는 파수꾼. 공격은 약하지만 곁(160)의 다친 아군을 초당 18씩 회복시킵니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 130, ether: 25 },
      buildTime: 7,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 420, armor: 2, moveSpeed: 58, attackDamage: 10, attackCooldown: 1, attackRange: 130, healPerSecond: 18, healRange: 160, sightRange: 290 },
      projectile: { style: 'beam', speed: 0, color: GOLD, fromY: 3 },
      visual: { hull: 'circle', size: 9, locomotion: 'legs' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'ms_come',
      name: '이리 와',
      description: '모스가 문짝을 땅에 쿵 찍어 주변(240)의 적을 부릅니다. 적은 4초 동안 모스만 공격하고, 그동안 모스가 받는 피해는 35% 줄어듭니다. 보스는 따르지 않습니다.',
      cooldown: 18,
      etherCost: 15,
      unlockLevel: 1,
      targeting: { type: 'global' },
      fromHero: true,
      effects: [{ kind: 'comeHere', radius: 240, sec: 4, guard: 0.35 }],
      fx: { shake: 0, particles: 'energy', color: GOLD },
      glyph: '◎',
    },
    {
      id: 'ms_boulder',
      name: '돌 던지기',
      description: '지정한 곳(반경 90)에 커다란 바위를 던져 160 피해를 주고 1초 동안 기절시킵니다. 바위는 8초 동안 남아, 곁(120)의 아군이 받는 피해를 20% 줄여 줍니다.',
      cooldown: 16,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'boulder', radius: 90, damage: 160, stun: 1, sec: 8, guard: 0.2 }],
      fx: { shake: 0, particles: 'debris', color: GOLD },
      glyph: '●',
    },
    {
      id: 'ms_gather',
      name: '불러들이기',
      description: '지정한 곳(반경 150)의 아군을 모스 곁으로 데려오고 최대 체력의 20%를 회복시킵니다. 거리에 상관없이 데려옵니다.',
      cooldown: 28,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      anywhere: true,
      effects: [{ kind: 'gatherUp', radius: 150, heal: 0.2 }],
      fx: { shake: 0, particles: 'energy', color: GOLD },
      glyph: '⇊',
    },
  ],
  deputy: {
    passive: {
      id: 'ms_deputyBack',
      name: '넓은 등',
      description: '모든 병력의 최대 체력이 6% 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.06 }],
    },
    skill: {
      id: 'ms_deputyBoulder',
      name: '돌 던지기',
      description: '지정한 곳(반경 85)에 커다란 바위가 떨어져 140 피해를 주고 1초 동안 기절시킵니다. 바위는 7초 동안 남아, 곁(115)의 아군이 받는 피해를 15% 줄여 줍니다.',
      cooldown: 30,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 85 },
      effects: [{ kind: 'boulder', radius: 85, damage: 140, stun: 1, sec: 7, guard: 0.15 }],
      fx: { shake: 0, particles: 'debris', color: GOLD },
      glyph: '●',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_msDoor',
      name: '두꺼운 문짝',
      description: '모스의 최대 체력이 단계마다 12%, 공격력이 6% 늘어납니다. (모스 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.12, filter: ME }, { stat: 'attackDamage', op: 'mul', value: 0.06, filter: ME }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ms_small' }, { type: 'unlockUnit', unitId: 'ms_slinger' }, { type: 'unlockSkill', skillId: 'ms_come' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '모스 최대 체력 +8%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ms_lamp' }, { type: 'unlockSkill', skillId: 'ms_boulder' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ms_gather' },
      { type: 'skillTweak', skillId: 'ms_boulder', effectScale: 1.2, label: '돌 던지기 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: ME }, label: '모스 최대 체력 +10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '모스 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['ms_slinger'] } }, label: '돌팔매꾼 사거리 +8%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, label: '모스 공격력 +10%' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'ms_come', cooldownMul: 0.8, label: '이리 와 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '모스 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'healPerSecond', op: 'mul', value: 0.2, filter: { unitIds: ['ms_lamp'] } }, label: '등불 파수꾼 회복량 +20%' },
      { type: 'skillTweak', skillId: 'ms_boulder', cooldownMul: 0.8, label: '돌 던지기 재사용 -20%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['ms_small', 'ms_slinger'] } }, label: '작은 파수꾼·돌팔매꾼 공격력 +10%' },
      { type: 'skillTweak', skillId: 'ms_gather', cooldownMul: 0.8, label: '불러들이기 재사용 -20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 모스 최대 체력 +12%' },
      { type: 'skillTweak', skillId: 'ms_come', cooldownMul: 0.75, label: '[극의] 이리 와 재사용 -25%' },
    ] },
  ],
};

export default commander;
