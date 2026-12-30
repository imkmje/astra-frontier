import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 이온 — 위상 기원의 영웅형 사령관 (4.55). (4.69) 「틈의 검객」: 사람처럼 서 있지만 사람이 아니다.
 * 정체성: 접힌 공간의 틈에서 걸어 나온 검객. 몸이 얇은 단면으로 썰려 공간에 어긋나 있고, 그 틈으로만 빛이 샌다.
 * 얼굴은 흑요석 가면, 두 팔 끝이 휘어진 위상 칼날이다.
 *  - 평타는 좁은 칼날 긋기. 빠르고, 한 대상에 몰아 넣는다.
 *  - 고유 장치 '위상 돌진': 누른 곳으로 공간을 건너뛰고(지형 무시), 지나온 길의 적을 베고 묶는다.
 *  - 진화: 처치로 단계가 오르면 단면 단검 → 연쇄 위상 베기(벤 칼날이 곁의 적에게 튄다) → 잔상 분신(반투명 분신이 따라 싸운다).
 *  - 궁극기 '위상 폭풍': 4초 동안 맞지 않고, 둘레 적 사이를 건너다니며 벤다.
 * 병력은 이온이 벤 공간에서 떨어져 나온 얇은 단면 조각들 (4.72 「접힌 공간」, 예전엔 칼날 결정).
 */
const HERO = 'ion_hero';
const IDS = ['ion_shard', 'ion_needle', 'ion_warden'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const EDGE = '#7fe9ff';

const commander: CommanderDef = {
  id: 'ion',
  name: '이온',
  title: '틈의 검객',
  origin: '위상',
  description: '“……틈. 보인다.” 접힌 공간의 틈에서 걸어 나온 검객. 사람처럼 서 있지만 몸이 얇은 단면으로 썰려 공간에 어긋나 있고, 그 틈으로만 빛이 샙니다. 얼굴은 흑요석 가면, 두 팔 끝은 휘어진 위상 칼날입니다. 위상 종족은 그를 ‘틈을 먹는 것’이라 부릅니다. 가장 큰 적의 빈틈으로 먼저 건너가 벱니다.',
  themeColor: EDGE,
  order: 23,
  startingSquad: [{ unitId: 'ion_shard', count: 3 }],
  hero: {
    callName: '이온',
    unit: {
      id: HERO,
      name: '틈의 검객 이온',
      description: '두 팔 끝의 위상 칼날로 좁고 빠르게 그어 한 적에게 몰아 넣습니다. 준 피해의 10%만큼 체력을 회복합니다. 벤 자리에는 공간이 갈라진 자국이 남습니다. 단계가 오르면 벤 칼날이 곁의 적에게 튀고, 끝내는 이온의 잔상이 함께 싸웁니다. 쓰러져도 잠시 뒤 기지의 틈에서 다시 걸어 나옵니다.',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1680, armor: 2, moveSpeed: 92, attackDamage: 27, attackCooldown: 0.5, attackRange: 42, sightRange: 330, lifesteal: 0.1 },
      projectile: { style: 'tracer', speed: 0, color: EDGE, cleave: { radius: 56, arc: 36 } },
      visual: { hull: 'diamond', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    respawnSec: 40,
    castRange: 420,
    rankKills: [5, 11, 20, 33, 50],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.06 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
    evolve: [
      { atTier: 2, name: '연쇄 위상 베기', description: '벤 칼날이 곁(150)의 다른 적 2기에게 튑니다(절반 피해).',
        modifiers: [{ stat: 'chain', op: 'add', value: 2 }] },
      { atTier: 3, name: '잔상 분신', description: '곁에 적이 있으면 10초마다 어긋난 공간에서 이온의 잔상 2기가 떨어져 나와 8초 동안 함께 싸웁니다.',
        modifiers: [{ stat: 'chain', op: 'add', value: 1 }],
        clones: { unitId: 'ion_shade', every: 10, count: 2, life: 8 } },
    ],
    lines: {
      boss: {
        default: '큰 것. 큰 틈.',
        en_bossTrain: '쇠줄 위의 것. 옆구리가 비었다.',
        en_juggernaut: '벽을 부수는 것. 나는 벽 사이로 간다.',
        en_hiveMother: '새끼들보다 먼저. 어미를 가른다.',
        en_archon: '막과 막 사이. 접힌 결이 보인다.',
        en_abyss: '깊은 곳의 것. 더 깊은 틈으로 보낸다.',
        en_cradle: '오래된 셈틀. 내 결은 세지 못한다.',
      },
      tier: ['칼날이 공간을 문다.', '한 번 긋는다. 셋이 갈라진다.', '나는 여럿. 어느 결이 나인가.'],
    },
  },
  ultimate: {
    name: '위상 폭풍',
    description: '이온이 4초 동안 공간 속으로 흩어집니다: 맞지 않고, 처음 자리 주변(240)의 적 사이를 0.2초마다 건너다니며 벱니다(한 번에 반경 50, 피해 70). 보스에게는 절반의 피해만 줍니다. 이온이 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'global' },
    atHero: true,
    effects: [],
    special: { kind: 'phaseStorm', duration: 4, radius: 240, interval: 0.2, damage: 70, splash: 50 },
    fx: { shake: 0.4, flash: true, particles: 'energy', color: EDGE },
  },
  mechanic: {
    type: 'phaseDash',
    name: '위상 돌진',
    description: '충전이 차면(14초) 이온 곁(420 안)의 한 곳을 누릅니다. 이온이 그곳까지 공간을 건너뛰고(바위·절벽도 지나갑니다. 다만 막힌 곳 위로는 이동하지 않습니다), 지나온 길(폭 70)의 적에게 피해 90을 주고 1.2초 동안 묶습니다(보스는 더 짧게). 건너뛴 뒤 2초 동안 이온이 받는 피해가 35% 줄어듭니다.',
    heroId: HERO,
    recharge: 14,
    maxDistance: 420,
    width: 70,
    damage: 90,
    stun: 1.2,
    guard: { sec: 2, reduce: 0.35 },
  },
  passive: {
    id: 'ion_fracture',
    name: '갈라진 결',
    description: '이온의 공격력이 10% 늘고 이온 병력의 공격 속도가 8% 빨라집니다.',
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'attackCooldown', op: 'mul', value: -0.074, filter: MINE }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 위상 돌진과 이온의 칼이 하는 일이 바뀐다 (규칙은 engine/ionDoc.ts, id 로 갈라 넣는다)
    { id: 'ion_docSwarm', name: '호위 검 교리', unlockLevel: 6,
      description: '갈라진 결 대신: 위상 돌진이 자동으로 나갑니다. 충전이 차 있을 때 이온 곁(420)의 내 병력이 체력 70% 아래로 적에게 붙들려 있으면, 이온이 그 곁으로 건너가 주변(130)의 적을 베고(90) 묶습니다. 내려선 곳 주변(160)의 내 병력은 4초 동안 받는 피해가 40% 줄고 공격 속도가 25% 빨라집니다. 직접 쓰면 충전이 비어 그동안은 지켜 주지 못합니다.',
      modifiers: [] },
    { id: 'ion_docEdge', name: '잇단 베기 교리', unlockLevel: 10,
      description: '갈라진 결 대신: 위상 돌진으로 지나온 길에서 적이 하나라도 쓰러지면 곧바로 다시 충전됩니다(연달아 3번까지, 그다음은 보통 충전). 그 대신 돌진 뒤 받는 피해 감소가 없습니다.',
      modifiers: [] },
    { id: 'ion_docLattice', name: '베어 낸 조각 교리', unlockLevel: 15,
      description: '갈라진 결은 그대로: 이온이 적을 쓰러뜨릴 때마다, 쓰러뜨리지 못해도 8초마다, 벤 공간에서 칼날 조각 1기가 떨어져 나와 40초 동안 싸웁니다(동시에 10기까지, 병력 상한에 들지 않음). 굴절 바늘·결 수호체는 에테르 값의 4분의 3을 자재로 대신 냅니다(에테르: 바늘 10 → 3, 수호체 25 → 6). 그 대신 칼날 조각을 공장에서 뽑을 수 없습니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'attackCooldown', op: 'mul', value: -0.074, filter: MINE }] },
  ],
  units: [
    {
      id: 'ion_shard',
      name: '칼날 조각',
      description: '이온이 벤 공간에서 떨어져 나온 얇은 단면 조각. 떠다니며 붙은 적을 긋습니다.',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 300, armor: 1, moveSpeed: 74, attackDamage: 15, attackCooldown: 0.75, attackRange: 36, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: EDGE, cleave: { radius: 42, arc: 40 } },
      visual: { hull: 'diamond', size: 7, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'ion_needle',
      name: '굴절 바늘',
      description: '얇게 썰린 단면 셋이 모인 몸. 공간을 꺾어 가는 빛 바늘을 쏘아, 칼날이 닿지 않는 먼 적을 맡습니다.',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 75, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 190, armor: 0, moveSpeed: 62, attackDamage: 20, attackCooldown: 1.1, attackRange: 240, sightRange: 300 },
      projectile: { style: 'rail', speed: 1200, color: '#bff6ff', trailLength: 16 },
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'ion_warden',
      name: '결 수호체',
      description: '두꺼운 검은 판이 방패처럼 둘러선 무거운 몸. 앞에서 맞아 주고, 넓게 쓸어 벱니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 130, ether: 25 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 780, armor: 4, moveSpeed: 52, attackDamage: 29, attackCooldown: 1.2, attackRange: 46, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: EDGE, cleave: { radius: 62, arc: 60 } },
      visual: { hull: 'hexagon', size: 12, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'ion_slash',
      name: '위상 베기',
      description: '이온이 누른 쪽으로 공간째 긋습니다. 칼날 길(폭 70, 길이 320) 위의 적이 한꺼번에 베입니다.',
      cooldown: 14,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'line', width: 70, length: 320 },
      fromHero: true,
      effects: [{ kind: 'beam', width: 70, length: 320, damagePerSecond: 400, duration: 0.35, wave: true }],
      fx: { shake: 0.15, flash: true, particles: 'energy', color: EDGE },
      glyph: '⟋',
    },
    {
      id: 'ion_mark',
      name: '공간 표식',
      description: '고른 곳(반경 110)의 공간을 접어 멈춥니다. 안의 적은 1.8초 동안 얼어붙고(보스는 더 짧게), 펴질 때 피해 110을 받습니다. 이온 곁에서만 쓸 수 있습니다.',
      cooldown: 22,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'freeze', radius: 110, seconds: 1.8 }, { kind: 'damageArea', radius: 110, damage: 110, delay: 1.8 }],
      fx: { shake: 0.2, particles: 'energy', color: EDGE },
      glyph: '◇',
    },
    {
      id: 'ion_rain',
      name: '단면 파편 비',
      description: '이온이 칼날 몇 개를 부숴 고른 곳(반경 150)에 파편 10개를 쏟습니다. 파편마다 떨어진 자리(50)에 피해 45를 줍니다.',
      cooldown: 30,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'bombardment', shells: 10, interval: 0.12, spread: 150, shellRadius: 50, damagePerShell: 45 }],
      fx: { shake: 0.25, particles: 'sparks', color: EDGE },
      glyph: '⁂',
    },
  ],
  deputy: {
    passive: {
      id: 'ion_deputyEdge',
      name: '결 나눔',
      description: '모든 아군 병력의 공격력이 4% 늘어납니다. 경장갑 병력은 7% 더 늘어납니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.04 }, { stat: 'attackDamage', op: 'mul', value: 0.07, filter: { tagsAny: ['light'] } }],
    },
    skill: {
      id: 'ion_deputySlash',
      name: '먼 위상 베기',
      description: '이온이 멀리서 공간을 그어 지정한 곳 주변(100)의 적에게 피해 125를 줍니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'damageArea', radius: 100, damage: 125, delay: 0.3 }],
      fx: { shake: 0.2, particles: 'energy', color: EDGE },
      glyph: '⟋',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ionEdge',
      name: '칼날 다시 기르기',
      description: '이온 공격력이 단계마다 10%, 최대 체력이 8% 늘어납니다. (이온 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '⟋',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ion_shard' }, { type: 'unlockUnit', unitId: 'ion_needle' }, { type: 'unlockSkill', skillId: 'ion_slash' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '이온 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ion_warden' }, { type: 'unlockSkill', skillId: 'ion_mark' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ion_rain' },
      { type: 'skillTweak', skillId: 'ion_slash', effectScale: 1.2, label: '위상 베기 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '이온 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '이온 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['ion_needle'] } }, label: '굴절 바늘 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '이온 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'ion_slash', cooldownMul: 0.8, label: '위상 베기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '이온 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: ME }, label: '이온 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'ion_mark', effectScale: 1.25, label: '공간 표식 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: ME }, label: '이온 공격 속도 +9%' },
      { type: 'skillTweak', skillId: 'ion_rain', effectScale: 1.2, label: '단면 파편 비 피해 +20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 이온 공격력 +12%' },
      { type: 'skillTweak', skillId: 'ion_slash', cooldownMul: 0.75, label: '[극의] 위상 베기 재사용 -25%' },
    ] },
  ],
};

export default commander;
