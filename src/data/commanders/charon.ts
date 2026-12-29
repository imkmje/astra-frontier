import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 카론 — 망령(잔향) 세력의 영웅형 사령관 (4.56). 사람이 아니라 뼈판과 재로 된 오래된 넋의 거인이다.
 * 정체성: 쓰러진 것을 거두어 커지는 자.
 *  - 성장: 곁에서 내 잔향 파동이 터질 때마다(내 병력이 쓰러질 때마다) 넋 하나를 거두어 커지고 세진다. 쓰러지면 넋 절반을 잃는다.
 *  - 고유 장치 '영혼 수확': 곁의 한 곳을 눌러 다 죽어 가는 내 병력을 바친다 → 잔향 파동 + 카론 회복 + 넋 탄환.
 *  - 궁극기 '망자의 행진': 최근 15초 안에 쓰러진 내 병력이 카론 곁에서 맞지 않는 망령으로 10초 동안 돌아온다.
 *    (에코의 '망자의 행렬'은 쓰러진 '적'을 일으키고, 카론은 쓰러진 '내 편'을 데려온다)
 */
const HERO = 'cha_hero';
const IDS = ['cha_thrall', 'cha_bonecaster', 'cha_ossuary'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const ASH = '#c4b8e8';

const commander: CommanderDef = {
  id: 'charon',
  name: '카론',
  title: '넋을 거두는 거인',
  origin: '잔향',
  description: '“쓰러진 자는 사라지지 않는다. 내게로 올 뿐.” 잿빛 폐허에서 깨어난 오래된 넋의 거인. 얼굴 없는 뼈판 가면 아래, 갈라진 가슴 속에 거둔 넋들이 작은 불빛처럼 떠돕니다. 곁에서 아군이 쓰러질수록 커지고, 때로는 스스로 아군을 바쳐 넋을 거둡니다.',
  themeColor: ASH,
  order: 24,
  startingSquad: [{ unitId: 'cha_thrall', count: 4 }],
  hero: {
    callName: '카론',
    unit: {
      id: HERO,
      name: '넋의 거인 카론',
      description: '뼈판과 재로 된 넋의 거인. 느리지만 단단하고, 멀리서 넋 덩이를 던져 맞은 자리 주변까지 태웁니다. 곁에서 내 병력이 쓰러질 때마다 넋을 거두어 몸이 커지고 강해집니다(최대 20). 쓰러지면 넋 절반을 잃고, 잠시 뒤 기지에서 다시 일어납니다.',
      side: 'player',
      tags: ['mech', 'heavy'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      // 4.68 지팡이를 든 강령술사 모습에 맞게: 가까이 쓸어 치기 → 멀리서 넋 덩이를 던져 맞은 자리 주변까지 태운다
      stats: { maxHp: 1900, armor: 4, moveSpeed: 58, attackDamage: 32, attackCooldown: 1.2, attackRange: 190, sightRange: 340 },
      projectile: { style: 'tracer', speed: 520, color: ASH, trailLength: 26, splashRadius: 52 },
      visual: { hull: 'hexagon', size: 15, locomotion: 'hover' },
      role: 'front',
    },
    respawnSec: 45,
    castRange: 420,
    rankKills: [5, 11, 20, 33, 50],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.06 }, { stat: 'attackDamage', op: 'mul', value: 0.06 }],
    evolve: [
      { atTier: 2, name: '넋 갑주', description: '거둔 넋이 뼈판 사이를 메웁니다: 받는 피해 -12%, 때린 피해의 12%만큼 체력을 채웁니다.',
        modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.12 }, { stat: 'lifesteal', op: 'add', value: 0.12 }] },
      { atTier: 3, name: '망령 수행단', description: '곁에 적이 있으면 12초마다 수행 망령 2기가 가슴에서 빠져나와 10초 동안 함께 싸웁니다.',
        clones: { unitId: 'cha_wraith', every: 12, count: 2, life: 10 } },
    ],
    lines: {
      boss: {
        default: '큰 넋이로구나. 무겁게 거두마.',
        en_bossTrain: '쇠로 된 행렬. 끝은 나의 행렬이다.',
        en_juggernaut: '벽을 부수는 자여. 무너진 것은 모두 내게로 온다.',
        en_hiveMother: '새끼를 낳는 어미라. 그 새끼들의 넋까지 받아 가마.',
        en_archon: '빛의 막 뒤에도 넋은 있다.',
        en_abyss: '깊은 곳에서 왔느냐. 나는 더 오래된 곳에서 왔다.',
        en_cradle: '오래된 요람. 잠든 넋이 많구나.',
      },
      tier: ['넋이 무겁다. 뼈가 단단해진다.', '쓰러진 자들이 내 갑주가 된다.', '나는 혼자 걷지 않는다.'],
    },
  },
  ultimate: {
    name: '망자의 행진',
    description: '최근 15초 안에 쓰러진 내 병력이(강한 것부터 16기까지) 카론 곁에서 망령으로 돌아와 10초 동안 맞지 않고 함께 싸웁니다. 끝날 때 각각 최대 체력의 30%에 해당하는 잔향 파동을 터뜨리고, 그 넋은 카론이 거둡니다. 카론이 살아 있어야 쓸 수 있습니다. (에코의 망자의 행렬은 쓰러진 적을, 카론은 쓰러진 아군을 데려옵니다)',
    targeting: { type: 'global' },
    atHero: true,
    effects: [],
    special: { kind: 'deadMarch', window: 15, duration: 10, max: 16, burst: 0.3 },
    fx: { shake: 0.35, flash: true, particles: 'smoke', color: ASH },
  },
  mechanic: {
    type: 'soulHarvest',
    name: '영혼 수확',
    description: '충전이 차면(22초) 카론 곁(420 안)의 한 곳을 누릅니다. 그 주변(반경 130)의 내 병력 가운데 체력이 적은 것부터 4기를 바칩니다: 바친 병력은 쓰러지며 잔향 파동을 터뜨리고, 카론은 그 최대 체력의 35%만큼 회복하며, 바친 병력마다 넋 탄환(피해 110)이 가장 가까운 적에게 날아갑니다. 따로, 카론 곁(480 안)에서 내 잔향 파동이 터질 때마다 넋 하나를 거두어 커집니다(넋 하나에 체력 +3%·공격력 +2.5%, 최대 20).',
    heroId: HERO,
    recharge: 22,
    radius: 130,
    castRange: 420,
    maxUnits: 4,
    heal: 0.35,
    boltDamage: 110,
    boltRange: 380,
    growRange: 480,
    growMax: 20,
    growHp: 0.03,
    growDmg: 0.025,
    growSize: 0.02,
  },
  passive: {
    id: 'cha_weight',
    name: '망자의 무게',
    description: '카론 병력의 잔향 파동 +10%(최대 체력 비율), 카론의 공격력이 8% 늘어납니다.',
    modifiers: [{ stat: 'echoPulse', op: 'add', value: 0.1, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 거둔 넋을 어디에 쓰는지가 바뀐다 (규칙은 engine/charonDoc.ts, id 로 갈라 넣는다)
    { id: 'cha_docHost', name: '망령 무리 교리', unlockLevel: 6,
      description: '망자의 무게 대신: 곁에서 잔향 파동이 터져도 카론이 넋을 거두어 커지지 않습니다. 그 대신 그 자리에서 수행 망령 하나가 일어나 8초 동안 함께 싸웁니다(한 번에 6기까지). 카론은 늘 처음 크기 그대로입니다.',
      modifiers: [] },
    { id: 'cha_docBone', name: '넋 쏟기 교리', unlockLevel: 10,
      description: '망자의 무게 대신: 영혼 수확이 내 병력을 바치지 않습니다. 그 대신 거둔 넋을 모두 쏟아, 누른 곳 주변(240)의 적에게 넋 하나마다 넋 탄환(피해 70)을 날리고 카론은 넋 하나마다 최대 체력 2%를 회복합니다. 넋이 3개 이상 있어야 하고, 쏟은 만큼 카론은 작아집니다. 충전 시간이 22초에서 18초로 짧아집니다. 잔향 파동 +10%는 그대로.',
      modifiers: [{ stat: 'echoPulse', op: 'add', value: 0.1, filter: MINE }] },
    { id: 'cha_docToll', name: '꺼지지 않는 넋 교리', unlockLevel: 15,
      description: '망자의 무게 대신: 카론 곁(320)의 내 병력은 넋 하나마다 받는 피해가 0.75% 줄어듭니다(최대 15%). 카론이 쓰러질 피해를 받을 때 넋이 4개 이상이면 쓰러지지 않고 넋을 모두 태워, 넋 하나마다 최대 체력 5%로 다시 일어서고 곁(200)의 적에게 넋 하나마다 14 피해(15초에 한 번). 그 대신 정말 쓰러지면 넋을 모두 잃습니다. 잔향 파동 +10%는 그대로.',
      modifiers: [{ stat: 'echoPulse', op: 'add', value: 0.1, filter: MINE }] },
  ],
  units: [
    {
      id: 'cha_thrall',
      name: '묶인 망자',
      description: '카론에게 묶인 싼 망령. 앞에 서서 할퀴고, 쓰러지면 잔향 파동으로 카론에게 넋을 바칩니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 230, armor: 1, moveSpeed: 66, attackDamage: 12, attackCooldown: 0.8, attackRange: 34, sightRange: 240 },
      projectile: { style: 'tracer', speed: 0, color: ASH, cleave: { radius: 36, arc: 50 } },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'cha_bonecaster',
      name: '뼈 투척자',
      description: '갈비뼈를 뽑아 던지는 망령. 뒤에서 먼 적을 맞힙니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 70, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 160, armor: 0, moveSpeed: 60, attackDamage: 17, attackCooldown: 1.1, attackRange: 220, sightRange: 290 },
      projectile: { style: 'tracer', speed: 700, color: '#e4dcf0', trailLength: 12 },
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'cha_ossuary',
      name: '납골 거수',
      description: '뼈 무더기가 뭉쳐 걷는 큰 망령. 앞에서 버티다 쓰러질 때 크게 터집니다(잔향 파동 +30%).',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 140, ether: 30 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 700, armor: 4, moveSpeed: 48, attackDamage: 28, attackCooldown: 1.3, attackRange: 48, sightRange: 270, echoPulse: 0.3 },
      projectile: { style: 'tracer', speed: 0, color: ASH, cleave: { radius: 60, arc: 90 } },
      visual: { hull: 'hexagon', size: 13, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'cha_toll',
      name: '조종 울림',
      description: '카론이 가슴 속 넋들을 울립니다. 고른 곳(반경 150)에 0.5초 뒤 피해 130을 줍니다.',
      cooldown: 16,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'damageArea', radius: 150, damage: 130, delay: 0.5 }],
      fx: { shake: 0.2, particles: 'smoke', color: ASH },
      glyph: '◉',
    },
    {
      id: 'cha_chains',
      name: '넋 사슬',
      description: '고른 곳(반경 120)의 적을 넋 사슬로 1.6초 묶고(보스는 더 짧게) 피해 60을 줍니다.',
      cooldown: 24,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'freeze', radius: 120, seconds: 1.6 }, { kind: 'damageArea', radius: 120, damage: 60 }],
      fx: { shake: 0.15, particles: 'smoke', color: ASH },
      glyph: '⛓',
    },
    {
      id: 'cha_ashfall',
      name: '잿비',
      description: '타다 남은 재와 뼛조각 9개가 하늘에서 고른 곳(반경 160)에 쏟아집니다. 하나마다 떨어진 자리(55)에 피해 46을 줍니다.',
      cooldown: 30,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'bombardment', shells: 9, interval: 0.14, spread: 160, shellRadius: 55, damagePerShell: 46 }],
      fx: { shake: 0.25, particles: 'smoke', color: ASH },
      glyph: '⁂',
    },
  ],
  deputy: {
    passive: {
      id: 'cha_deputyWeight',
      name: '거두는 손',
      description: '모든 아군 병력의 최대 체력이 3% 늘어납니다. 보병은 6% 더 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'maxHp', op: 'mul', value: 0.06, filter: { tagsAny: ['infantry'] } }],
    },
    skill: {
      id: 'cha_deputyToll',
      name: '먼 조종 울림',
      description: '카론이 멀리서 넋을 울려 지정한 곳 주변(120)의 적에게 피해 140을 줍니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'damageArea', radius: 120, damage: 140, delay: 0.5 }],
      fx: { shake: 0.2, particles: 'smoke', color: ASH },
      glyph: '◉',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_chaBones',
      name: '뼈판 덧대기',
      description: '카론 최대 체력이 랭크마다 10%, 공격력이 6% 늘어납니다. (카론 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.1, filter: ME }, { stat: 'attackDamage', op: 'mul', value: 0.06, filter: ME }],
      glyph: '◉',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'cha_thrall' }, { type: 'unlockUnit', unitId: 'cha_bonecaster' }, { type: 'unlockSkill', skillId: 'cha_toll' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '카론 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'cha_ossuary' }, { type: 'unlockSkill', skillId: 'cha_chains' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'cha_ashfall' },
      { type: 'skillTweak', skillId: 'cha_toll', effectScale: 1.2, label: '조종 울림 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '카론 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '카론 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['cha_bonecaster'] } }, label: '뼈 투척자 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '카론 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'cha_toll', cooldownMul: 0.8, label: '조종 울림 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '카론 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: ME }, label: '카론 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'cha_chains', effectScale: 1.25, label: '넋 사슬 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'echoPulse', op: 'add', value: 0.05, filter: MINE }, label: '카론 병력 잔향 파동 +5%' },
      { type: 'skillTweak', skillId: 'cha_ashfall', effectScale: 1.2, label: '잿비 피해 +20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 카론 최대 체력 +12%' },
      { type: 'skillTweak', skillId: 'cha_toll', cooldownMul: 0.75, label: '[극의] 조종 울림 재사용 -25%' },
    ] },
  ],
};

export default commander;
