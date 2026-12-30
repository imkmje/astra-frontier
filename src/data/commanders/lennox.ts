import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 레녹스 — 강철 기원, 직접 강화복을 입고 날아다니며 싸우는 발명가 사령관 (4.43).
 * 정체성: 자기가 만든 비행 강화복 '마크 7'을 입고 전선 위를 낮게 난다. 손바닥·발바닥 추진기로 떠 있지만
 *  높이 솟지는 못해서 바위·절벽은 넘지 못한다(길찾기는 땅 병력과 같다).
 *  - 고유 장치 '강화복 모드': 버튼 하나로 추진 → 포격 → 방벽을 차례로 바꾼다.
 *  - 주력 스킬은 강화복 곁에서만 쓴다. '추진 강하'는 강화복이 직접 날아가 내려찍는다.
 *  - 강화복이 쓰러져도 패배가 아니고, 잠시 뒤 기지에서 새 강화복이 나온다.
 * 병력은 강화복 기술을 나눠 입은 소수 정예.
 */
const HERO = 'lnx_suit';
const IDS = ['lnx_exo', 'lnx_drone', 'lnx_lancer'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };

const commander: CommanderDef = {
  id: 'lennox',
  name: '레녹스',
  title: '하늘을 나는 발명가',
  origin: '강철',
  description: '“설명서? 내가 쓴 거라 안 읽어도 돼.” 군수 회사를 박차고 나와 차고에서 비행 강화복을 만든 천재 발명가. 사령실 대신 강화복 안에서, 농담을 섞어 가며 지휘합니다.',
  themeColor: '#62e0d0',
  order: 21,
  startingSquad: [{ unitId: 'lnx_exo', count: 3 }],
  hero: {
    callName: '레녹스',
    unit: {
      id: HERO,
      name: "강화복 '마크 7'",
      description: '레녹스가 직접 입고 나는 비행 강화복. 낮게 떠서 빠르게 움직이지만 바위·절벽은 넘지 못합니다. 쓰러져도 잠시 뒤 기지에서 새 강화복이 나옵니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1990, armor: 4, moveSpeed: 74, attackDamage: 45, attackCooldown: 0.7, attackRange: 190, sightRange: 360, healPerSecond: 0 },
      projectile: { style: 'tracer', speed: 1400, color: '#8ff5e8', trailLength: 16 },
      visual: { hull: 'diamond', size: 9, turret: { length: 8, width: 3 }, locomotion: 'hover' },
      role: 'front',
    },
    respawnSec: 36,
    castRange: 440,
    rankKills: [5, 12, 23, 38, 57],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.07 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
    lines: {
      boss: {
        default: '와, 크다. 저건 설명서 좀 읽어 보고 싶네.',
        en_bossTrain: '열차 상대로 날아다니기? 반칙이라고 하지 마.',
        en_juggernaut: '벽 부수는 기계라. 날아다니는 사람은 어떻게 부수려나?',
        en_hiveMother: '알 낳는 거대 벌레. 오늘 점심은 거르자.',
        en_archon: '보호막 두께 측정 중… 음, 그냥 세게 치면 되겠다.',
        en_abyss: '심연의 어미? 이름 지은 사람 감각 좋네. 처리는 내가 할게.',
        en_cradle: '옛날 컴퓨터를 다루는 법? 전원 버튼부터 찾는 거지.',
      },
      tier: ['출력 20% 상승. 아직 몸풀기야.', '추진기 과열 직전, 딱 좋아!', '마크 7 전력 개방. 설명서엔 없는 기능이야.'],
    },
  },
  ultimate: {
    name: '전 출력 비행 포격',
    description: '레녹스가 높이 떠올라 10초 동안 아래 넓은 원(300) 안의 적을 손바닥 광선으로 잇달아 쏩니다(한 발 70, 작은 범위 피해). 떠 있는 동안은 맞지 않지만 움직일 수 없습니다. 레녹스가 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'global' },
    atHero: true,
    effects: [],
    special: { kind: 'skyStrike', duration: 10, radius: 300, interval: 0.2, damage: 70, splash: 45 },
    fx: { shake: 0.4, flash: true, particles: 'sparks', color: '#ffd36b' },
  },
  mechanic: {
    type: 'overdrive',
    name: '과부하 폭주',
    description: '강화복 출력 막대가 자동으로 찹니다(적 곁에서 싸우면 훨씬 빨리). 가득 차면 눌러서 12초 폭주: 공격 속도 +60%·공격력 +30%·이동 속도 +25%, 평타가 손바닥 광선 연사로 바뀌고 1.5초마다 가슴 광선을 자동으로 쏩니다. 끝나면 5초 동안 과열되어 느려집니다.',
    heroId: HERO,
    idleTime: 70,
    combatTime: 22,
    combatRadius: 320,
    duration: 12,
    overheat: 5,
    burst: [
      { stat: 'attackCooldown', op: 'mul', value: -0.375 },
      { stat: 'attackDamage', op: 'mul', value: 0.3 },
      { stat: 'moveSpeed', op: 'mul', value: 0.25 },
      { stat: 'armor', op: 'add', value: 2 },
    ],
    heat: [{ stat: 'moveSpeed', op: 'mul', value: -0.35 }, { stat: 'attackCooldown', op: 'mul', value: 0.3 }],
    burstProjectile: { style: 'tracer', speed: 2400, color: '#e6fffb', trailLength: 26 },
    chestEvery: 1.5,
    chestDamage: 70,
    chestRange: 300,
    chestWidth: 30,
  },
  passive: {
    id: 'lnx_arcReactor',
    name: '가슴 반응로',
    description: '강화복이 초당 최대 체력의 0.6%를 스스로 회복하고, 모든 스킬의 재사용 대기 시간이 8% 줄어듭니다.',
    modifiers: [{ stat: 'regen', op: 'add', value: 0.006, filter: ME }, { stat: 'skillCooldown', op: 'mul', value: -0.08 }],
  },
  doctrines: [
    // 교리 규칙은 엔진 src/engine/lennoxDoc.ts (id 로 갈라 넣는다)
    { id: 'lnx_docSquad', name: '과열 운전 교리', unlockLevel: 6,
      description: '가슴 반응로 대신: 과부하 폭주가 스스로 끝나지 않습니다. 켜 둔 16초 동안 열이 차며 폭주 세기가 0.6배에서 1.7배까지 커집니다(공격력·공격 속도). 다시 누르면 열을 식히며, 쌓인 열만큼 체력을 회복하고(최대 20%) 열만큼만 과열됩니다(최대 5초). 열이 가득 차면 3초 멈춰 선 뒤 5초 과열됩니다.',
      modifiers: [] },
    { id: 'lnx_docShowoff', name: '무인 편대 교리', unlockLevel: 10,
      description: '가슴 반응로 대신: 강화복 곁을 무인기 4기가 따라다니며 강화복이 노리는 적을 함께 쏩니다(1기당 1초에 5 피해, 장갑 3 무시). 과부하 폭주 동안은 4기가 더 붙습니다.',
      modifiers: [] },
    { id: 'lnx_docTeam', name: '낙하 충격 교리', unlockLevel: 15,
      description: '가슴 반응로 대신: 강화복이 내려앉을 때(추진 강하·귀환·다시 출격) 반경 120을 내려찍어 90 피해를 주고 조금 밀쳐내며 0.8초 묶습니다(보스는 피해만). 내려앉은 뒤 3초 동안 강화복이 받는 피해가 40% 줄어듭니다. 다시 출격할 때는 기지가 아니라 싸우고 있는 병력 곁으로 곧장 떨어집니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'lnx_exo',
      name: '외골격 보병',
      description: '강화복 기술을 덜어 만든 보급형 외골격을 입은 보병. 손목 레이저로 쏩니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 325, armor: 2, moveSpeed: 58, attackDamage: 16, attackCooldown: 0.7, attackRange: 130, sightRange: 260 },
      projectile: { style: 'tracer', speed: 1200, color: '#8ff5e8', trailLength: 8 },
      visual: { hull: 'square', size: 8, turret: { length: 6, width: 2 }, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'lnx_drone',
      name: '정비 드론',
      description: '강화복을 따라다니며 수리해 주는 작은 드론. 레녹스가 이름을 하나씩 붙여 줬습니다.',
      side: 'player',
      tags: ['drone', 'light', 'support'],
      cost: { alloy: 75, ether: 15 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 175, armor: 0, moveSpeed: 70, attackDamage: 4, attackCooldown: 1, attackRange: 120, healPerSecond: 13, healRange: 150, sightRange: 260 },
      projectile: { style: 'bullet', speed: 600, color: '#8ff5e8', trailLength: 4 },
      visual: { hull: 'circle', size: 7, locomotion: 'hover' },
      role: 'back',
      maxActive: 4,
    },
    {
      id: 'lnx_lancer',
      name: '미사일 포대',
      description: '어깨 미사일 기술을 바퀴 달린 포대에 얹었습니다. 멀리서 작은 미사일을 퍼붓습니다.',
      side: 'player',
      tags: ['vehicle', 'siege'],
      cost: { alloy: 120, ether: 25 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 375, armor: 2, moveSpeed: 48, attackDamage: 34, attackCooldown: 2, attackRange: 270, sightRange: 310 },
      projectile: { style: 'missile', speed: 460, color: '#9ff', trailLength: 12, splashRadius: 38 },
      visual: { hull: 'hexagon', size: 11, turret: { length: 10, width: 4 }, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'lnx_dive',
      name: '추진 강하',
      description: '강화복이 지정한 곳으로 날아가 내려찍어 주변(110)의 적에게 피해 130을 줍니다. 바위·절벽을 만나면 그 앞에서 내려앉습니다. 강화복 곁에서만 쓸 수 있습니다.',
      cooldown: 18,
      etherCost: 20,
      unlockLevel: 1,
      heroLeap: true,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'damageArea', radius: 110, damage: 130, delay: 0.3 }],
      fx: { shake: 0.3, particles: 'debris', color: '#62e0d0' },
      glyph: '⇣',
    },
    {
      id: 'lnx_unibeam',
      name: '가슴 광선',
      description: '강화복 가슴 반응로에서 누른 쪽으로 굵은 광선을 3초 쏩니다. 쏘는 동안 광선은 강화복을 따라 움직입니다.',
      cooldown: 40,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'line', width: 56, length: 420 },
      fromHero: true,
      effects: [{ kind: 'beam', width: 56, length: 420, damagePerSecond: 90, duration: 3 }],
      fx: { shake: 0.15, flash: true, particles: 'energy', color: '#8ff5e8' },
      glyph: '◉',
    },
    {
      id: 'lnx_swarm',
      name: '어깨 미사일 일제 사격',
      description: '어깨에서 작은 미사일 14발을 구역에 흩뿌립니다. 절반은 구역 안의 적을 찾아가 맞힙니다. 강화복 곁에서만 쓸 수 있습니다.',
      cooldown: 60,
      etherCost: 40,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'bombardment', shells: 14, interval: 0.12, spread: 170, shellRadius: 42, damagePerShell: 48, aim: true }],
      fx: { shake: 0.25, particles: 'sparks', color: '#9ff' },
      glyph: '⁂',
    },
  ],
  deputy: {
    passive: {
      id: 'lnx_deputyPatch',
      name: '원격 펌웨어 갱신',
      description: '모든 아군 병력의 공격 속도가 3% 빨라집니다. 기계·드론 병력은 8% 더 빨라집니다.',
      modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.03 }, { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { tagsAny: ['mech', 'drone'] } }],
    },
    skill: {
      id: 'lnx_deputyStrike',
      name: '무인 강화복 낙하',
      description: '빈 강화복 한 벌을 지정한 곳에 들이박아 주변(100)의 적에게 피해 125를 줍니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'damageArea', radius: 100, damage: 125, delay: 0.5 }],
      fx: { shake: 0.25, particles: 'debris', color: '#62e0d0' },
      glyph: '⇣',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_suitReactor',
      name: '반응로 출력 상향',
      description: '강화복 공격력이 단계마다 10%, 최대 체력이 8% 늘어납니다. (레녹스 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '◉',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'lnx_exo' }, { type: 'unlockUnit', unitId: 'lnx_drone' }, { type: 'unlockSkill', skillId: 'lnx_dive' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '강화복 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'lnx_lancer' }, { type: 'unlockSkill', skillId: 'lnx_unibeam' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'lnx_swarm' },
      { type: 'skillTweak', skillId: 'lnx_dive', effectScale: 1.2, label: '추진 강하 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '강화복 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '레녹스 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'healPerSecond', op: 'mul', value: 0.25, filter: { unitIds: ['lnx_drone'] } }, label: '정비 드론 수리량 +25%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '강화복 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'lnx_dive', cooldownMul: 0.8, label: '추진 강하 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '레녹스 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: ME }, label: '강화복 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'lnx_unibeam', effectScale: 1.25, label: '가슴 광선 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: ME }, label: '강화복 사거리 +10%' },
      { type: 'skillTweak', skillId: 'lnx_swarm', effectScale: 1.2, label: '미사일 일제 사격 피해 +20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 강화복 공격력 +12%' },
      { type: 'skillTweak', skillId: 'lnx_swarm', cooldownMul: 0.75, label: '[극의] 미사일 일제 사격 재사용 -25%' },
    ] },
  ],
};

export default commander;
