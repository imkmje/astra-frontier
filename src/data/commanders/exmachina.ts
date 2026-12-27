import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 엑스마키나 — 천인 기원의 영웅형 사령관 (5.8). 칭호 「집행자」.
 * 정체성: 하늘 너머 '성소'가 만든 기계 천사. 흰 도자기 갑옷·금 테두리, 얼굴 없는 거울 가면에 세로로 그은 빛 한 줄,
 *   머리 뒤에서 도는 황동 톱니 후광, 칼날 모양 금속판이 떠서 펼쳐진 날개, 두 갈래 창.
 *   봉인이 풀리던 날 개척 전선에 내려와 '판결이 끝날 때까지' 머물기로 했다. 말수가 적고 단정하다.
 *  - 평타는 두 갈래 창으로 찌르기(앞으로 길게 꿰뚫는 휩쓸기).
 *  - 고유 장치 '강림': 하늘로 솟았다가 고른 곳에 내리꽂힌다. 적은 피해·멈춤, 아군은 회복.
 *  - 궁극기 '제네시스': 떠올라 후광을 펼치고 전장 곳곳의 적에게 빛기둥을 내린다. 끝나면 아군 회복·부활의 빛 되살림.
 *  - 승천: 20레벨 뒤 쌓인 경험치 1000마다 승천 1 (끝없음). 승천마다 엑스마키나 체력·공격력 +2%. (data/ascension.ts)
 * 병력은 성소에서 함께 내려온 기계 천사들: 계시 드론·성문 수호기·천상 포격기·제단 운반선.
 */
const HERO = 'exm_hero';
const IDS = ['exm_drone', 'exm_warden', 'exm_cannon', 'exm_altar'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const ALL: UnitFilter = { unitIds: [...IDS, HERO] };
const GOLD = '#ffd77a';

const commander: CommanderDef = {
  id: 'exmachina',
  name: '엑스마키나',
  title: '집행자',
  origin: '천인',
  description: '“판결은 이미 내려졌다. 나는 집행할 뿐.” 하늘 너머 성소가 빚은 기계 천사. 흰 도자기 갑옷에 얼굴 없는 거울 가면, 머리 뒤에서 황동 톱니 후광이 돕니다. 두 갈래 창으로 적을 꿰뚫고, 하늘로 솟았다가 전장 한가운데로 내리꽂힙니다. 20레벨이 끝이 아닙니다. 싸울수록 승천하여 끝없이 강해집니다.',
  themeColor: GOLD,
  order: 33,
  startingSquad: [{ unitId: 'exm_drone', count: 3 }],
  hero: {
    callName: '엑스마키나',
    unit: {
      id: HERO,
      name: '집행자 엑스마키나',
      description: '두 갈래 창으로 앞을 길게 찔러 꿰뚫습니다(창끝 앞의 적 여럿이 함께 맞음). 천인이라 전투마다 한 번 쓰러져도 빛으로 다시 일어서고, 성광 보호막과 후광을 두릅니다. 단계가 오르면 창끝에 빛이 실리고, 끝내는 날개판을 펼쳐 더 빠르고 단단해집니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1510, armor: 5, moveSpeed: 74, attackDamage: 30, attackCooldown: 0.95, attackRange: 62, sightRange: 340 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 70, arc: 26 } },
      visual: { hull: 'diamond', size: 10, locomotion: 'foot' },
      role: 'front',
    },
    respawnSec: 45,
    castRange: 440,
    rankKills: [5, 12, 23, 38, 57],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.06 }, { stat: 'attackDamage', op: 'mul', value: 0.06 }],
    evolve: [
      { atTier: 2, name: '성화된 창끝', description: '창끝에 빛이 실립니다. 공격력이 12% 늘어납니다.', modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.12 }] },
      { atTier: 3, name: '심판의 날개', description: '날개판이 활짝 펼쳐집니다. 공격 속도가 15% 빨라지고 받는 피해가 10% 줄어듭니다.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.13 }, { stat: 'damageTaken', op: 'mul', value: -0.1 }] },
    ],
    lines: {
      boss: {
        default: '네 이름이 명부에 있다. 판결을 집행한다.',
        en_bossTrain: '쇠로 만든 뱀. 성소의 기록에도 없는 이단이다.',
        en_juggernaut: '성벽을 부수는 자여, 성문 앞에서 멈춰라.',
        en_hiveMother: '낳고 또 낳는구나. 오늘로 끝이다.',
        en_archon: '빛을 흉내 내는 막이라. 진짜 빛을 보여 주마.',
        en_abyss: '깊은 곳의 것아, 하늘이 내려다보고 있다.',
        en_cradle: '오래 떠돈 배여. 이제 쉬어라.',
        en_agwi: '봉인을 먹던 굶주림. 성소가 나를 보낸 까닭이 너다.',
      },
      tier: ['후광이 돈다. 집행을 시작한다.', '창끝에 빛이 실렸다.', '날개를 펼친다. 판결의 시간이다.'],
    },
  },
  ultimate: {
    name: '제네시스',
    description: '엑스마키나가 하늘로 떠올라 톱니 후광을 전장 위로 펼칩니다. 6초 동안 0.6초마다 전장 곳곳의 적 6기(가장 센 적 셋은 매번, 나머지는 돌아가며)에게 빛기둥을 내려 주변(70) 피해 320을 줍니다. 떠 있는 동안은 피해를 받지 않습니다. 끝나는 순간 모든 아군이 최대 체력의 30%를 회복하고, 이미 쓴 「부활의 빛」이 다시 켜집니다. 보스에게는 피해가 70%만 들어갑니다. 엑스마키나가 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'global' },
    atHero: true,
    effects: [],
    special: { kind: 'genesis', duration: 6, interval: 0.6, pillars: 6, radius: 70, damage: 320, heal: 0.3 },
    fx: { shake: 0.2, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'descent',
    name: '강림',
    description: '버튼을 누른 뒤 엑스마키나 곁(500 안)의 한 곳을 누르면, 하늘 높이 솟구쳤다가 1.8초 뒤 그곳에 내리꽂힙니다(솟아 있는 동안 피해를 받지 않음). 내려앉은 주변(180)의 적은 360 피해를 받고 밀려나며 1.2초 동안 멈추고(보스는 밀리지 않고 짧게 멈춤), 아군은 최대 체력의 20%를 회복합니다. 재사용 대기 시간은 40초입니다.',
    heroId: HERO,
    recharge: 40,
    maxDistance: 500,
    rise: 1.8,
    radius: 180,
    damage: 360,
    stun: 1.2,
    heal: 0.2,
  },
  passive: {
    id: 'exm_oath',
    name: '집행의 서약',
    description: '엑스마키나의 공격력이 8% 늘어납니다. 엑스마키나와 병력 모두의 최대 체력이 5% 늘어납니다.',
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.05, filter: ALL }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 강림을 쓰는 방식이 바뀐다 (규칙은 engine/exmachinaDoc.ts, id 로 갈라 넣는다)
    { id: 'exm_docChoir', name: '구원 강림', unlockLevel: 6,
      description: '집행의 서약 대신: 강림이 아군을 살리러 내려앉습니다. 주변(180)의 아군은 최대 체력 40%를 회복하고 4초 동안 받는 피해가 30% 줄며, 20초 안에 쓰러진 내 병력 2기가 착지 곁에 체력 50%로 되살아납니다. 그 대신 적에게는 피해가 절반이고, 밀어내기만 할 뿐 멈추게 하지 못합니다.',
      modifiers: [] },
    { id: 'exm_docJudge', name: '끝없는 집행', unlockLevel: 10,
      description: '집행의 서약 대신: 엑스마키나가 적을 쓰러뜨릴 때마다 강림 충전이 8%(정예 20%, 보스 40%) 찹니다. 쉬지 않고 내리꽂으세요. 그 대신 강림이 아군을 회복시키지 않고, 엑스마키나가 받는 피해가 15% 늘어납니다.',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: 0.15, filter: ME }] },
    { id: 'exm_docSanctum', name: '수행 드론', unlockLevel: 15,
      description: '집행의 서약 대신: 강림할 때 엑스마키나 곁(450)의 계시 드론이 모두 함께 내려앉아 착지 주변에 둘러서고, 각각 주변(60)에 피해 60을 줍니다. 계시 드론의 최대 체력이 25% 늘어납니다. 그 대신 강림 충전 속도가 20% 줄어듭니다(다 차기까지 40초 → 50초).',
      modifiers: [
        { stat: 'mechCharge', op: 'mul', value: -0.2 },
        { stat: 'maxHp', op: 'mul', value: 0.25, filter: { unitIds: ['exm_drone'] } },
      ] },
  ],
  units: [
    {
      id: 'exm_drone',
      name: '계시 드론',
      description: '도자기 고리 한가운데 금빛 눈 하나가 박힌 작은 비행 드론. 하늘에서 빛살을 쏩니다. 값이 싸고 빠릅니다.',
      side: 'player',
      tags: ['air', 'mech', 'light'],
      cost: { alloy: 70, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 115, armor: 0, moveSpeed: 96, attackDamage: 9, attackCooldown: 0.8, attackRange: 180, sightRange: 280 },
      projectile: { style: 'tracer', speed: 900, color: GOLD, trailLength: 12 },
      visual: { hull: 'circle', size: 7, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'exm_warden',
      name: '성문 수호기',
      description: '성문 모양의 큰 방패를 앞세운 두 발 기계. 앞줄을 막아섭니다. 맞은 적은 2초 동안 수호기만 노립니다(도발, 보스 제외).',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 140, ether: 20 },
      buildTime: 8,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 745, armor: 6, moveSpeed: 50, attackDamage: 18, attackCooldown: 1.3, attackRange: 42, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 44, arc: 40 }, taunt: 2 },
      visual: { hull: 'square', size: 11, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'exm_cannon',
      name: '천상 포격기',
      description: '땅 위에 떠서 오르간 관처럼 긴 금빛 포신을 하늘로 세운 포격 기계. 멀리 있는 적 무리에 빛 포탄을 떨어뜨립니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 190, ether: 60 },
      buildTime: 11,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 390, armor: 2, moveSpeed: 46, attackDamage: 48, attackCooldown: 3, attackRange: 420, sightRange: 440 },
      projectile: { style: 'shell', speed: 380, color: '#ffe7a0', trailLength: 14, splashRadius: 55, arc: true },
      visual: { hull: 'hexagon', size: 12, turret: { length: 18, width: 4 }, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'exm_altar',
      name: '제단 운반선',
      description: '금빛 화로를 얹은 하늘 제단. 곁의 아군을 회복시키고, 엑스마키나 곁(220)에 있으면 엑스마키나를 초당 최대 체력의 2%씩 회복시킵니다. 한 번에 한 척만 띄울 수 있습니다.',
      side: 'player',
      tags: ['air', 'vehicle', 'heavy'],
      cost: { alloy: 260, ether: 80 },
      buildTime: 15,
      unlockLevel: 5,
      deployMode: 'factory',
      maxActive: 1,
      stats: { maxHp: 990, armor: 3, moveSpeed: 58, attackDamage: 0, attackCooldown: 1, attackRange: 160, healPerSecond: 22, healRange: 170, sightRange: 300 },
      projectile: { style: 'beam', speed: 0, color: GOLD, trailLength: 0, splashRadius: 0 },
      aura: { id: 'exm_altarAura', radius: 220, modifiers: [{ stat: 'regen', op: 'add', value: 0.02, filter: ME }] },
      visual: { hull: 'capsule', size: 18, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'exm_verdict',
      name: '판결',
      description: '엑스마키나 곁(440 안)의 한 곳에 하늘에서 빛의 창을 내리꽂습니다. 0.4초 뒤 주변(70)의 적에게 피해 480을 주고 0.6초 동안 멈춥니다.',
      cooldown: 12,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 70 },
      effects: [
        { kind: 'damageArea', radius: 70, damage: 480, delay: 0.4 },
        { kind: 'shove', radius: 70, distance: 0, stun: 0.6, delay: 0.4 },
      ],
      fx: { shake: 0.25, particles: 'energy', color: GOLD },
      glyph: '↓',
    },
    {
      id: 'exm_sanctum',
      name: '성역',
      description: '한 곳에 빛의 둥근 지붕(반경 140)을 8초 동안 세웁니다. 적 탄을 막고(내구 1500) 적을 밖으로 밀어내며, 안의 아군은 체력 150을 회복하고 받는 피해가 20% 줄어듭니다.',
      cooldown: 30,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 140 },
      effects: [
        { kind: 'barrier', radius: 140, hp: 1500, duration: 8 },
        { kind: 'heal', amount: 150, radius: 140 },
        { kind: 'buff', duration: 8, radius: 140, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.2 }] },
      ],
      fx: { shake: 0.1, particles: 'energy', color: GOLD },
      glyph: '◠',
    },
    {
      id: 'exm_eye',
      name: '계시의 눈',
      description: '한 곳(반경 200)을 성소의 눈으로 꿰뚫어 봅니다. 안의 적은 10초 동안 표식이 붙어 받는 피해가 25% 늡니다.',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'mark', radius: 200, duration: 10, damageTaken: 0.25 }],
      fx: { shake: 0, particles: 'energy', color: GOLD },
      glyph: '◉',
    },
  ],
  deputy: {
    passive: {
      id: 'exm_deputyHalo',
      name: '먼 후광',
      description: '모든 아군 병력의 최대 체력이 4% 늘고 받는 피해가 3% 줄어듭니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.04 }, { stat: 'damageTaken', op: 'mul', value: -0.03 }],
    },
    skill: {
      id: 'exm_deputyVerdict',
      name: '먼 판결',
      description: '엑스마키나가 하늘 너머에서 빛의 창을 한 자루 내리꽂아 주변(80)의 적에게 피해 290을 주고 0.5초 동안 기절시킵니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 80 },
      effects: [{ kind: 'damageArea', radius: 80, damage: 290, delay: 0.5 }, { kind: 'shove', radius: 80, distance: 0, stun: 0.5, delay: 0.5 }],
      fx: { shake: 0.2, particles: 'energy', color: GOLD },
      glyph: '↓',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_exmHalo',
      name: '톱니 후광 조율',
      description: '엑스마키나 공격력이 랭크마다 10%, 최대 체력이 8% 늘어납니다. (엑스마키나 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '✶',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'exm_drone' }, { type: 'unlockUnit', unitId: 'exm_warden' }, { type: 'unlockSkill', skillId: 'exm_verdict' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '엑스마키나 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'exm_cannon' }, { type: 'unlockSkill', skillId: 'exm_sanctum' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'exm_eye' },
      { type: 'skillTweak', skillId: 'exm_verdict', effectScale: 1.2, label: '판결 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'unlockUnit', unitId: 'exm_altar' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '엑스마키나 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['exm_cannon'] } }, label: '천상 포격기 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '엑스마키나 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'exm_verdict', cooldownMul: 0.8, label: '판결 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '엑스마키나 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: ME }, label: '엑스마키나 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'exm_sanctum', effectScale: 1.25, label: '성역 효과 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '엑스마키나 공격력 +8%' },
      { type: 'skillTweak', skillId: 'exm_eye', cooldownMul: 0.85, label: '계시의 눈 재사용 -15%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 엑스마키나 공격력 +12%' },
      { type: 'skillTweak', skillId: 'exm_verdict', cooldownMul: 0.75, label: '[극의] 판결 재사용 -25%' },
    ] },
  ],
};

export default commander;
