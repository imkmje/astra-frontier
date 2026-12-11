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
const ALL: UnitFilter = { unitIds: [...IDS, HERO] };

const commander: CommanderDef = {
  id: 'lennox',
  name: '레녹스',
  title: '하늘을 나는 발명가',
  origin: '강철',
  description: '“설명서? 내가 쓴 거라 안 읽어도 돼.” 군수 회사를 박차고 나와 차고에서 비행 강화복을 만든 천재 발명가. 사령실 대신 강화복 안에서, 농담을 섞어 가며 지휘한다.',
  themeColor: '#62e0d0',
  order: 21,
  startingSquad: [{ unitId: 'lnx_exo', count: 3 }],
  hero: {
    callName: '강화복',
    unit: {
      id: HERO,
      name: "강화복 '마크 7'",
      description: '레녹스가 직접 입고 나는 비행 강화복. 낮게 떠서 빠르게 움직이지만 바위·절벽은 넘지 못한다. 쓰러져도 잠시 뒤 기지에서 새 강화복이 나온다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1500, armor: 4, moveSpeed: 74, attackDamage: 30, attackCooldown: 0.7, attackRange: 190, sightRange: 360, healPerSecond: 0 },
      projectile: { style: 'tracer', speed: 1400, color: '#8ff5e8', trailLength: 16 },
      visual: { hull: 'diamond', size: 9, turret: { length: 8, width: 3 }, locomotion: 'hover' },
      role: 'front',
    },
    respawnSec: 50,
    castRange: 440,
    rankKills: [8, 20, 40, 70, 110],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.07 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
  },
  mechanic: {
    type: 'suitMode',
    name: '강화복 모드',
    description: '강화복을 세 가지 모드로 바꿔 입는다. 추진: 이동 속도 +60%. 포격: 사거리 +45%·공격력 +40%, 대신 느려진다. 방벽: 장갑 +4, 둘레 아군이 받는 피해 -20%. 바꾼 뒤 6초는 다시 못 바꾼다.',
    heroId: HERO,
    switchCooldown: 6,
    modes: [
      { id: 'thrust', name: '추진', description: '이동 속도 +60%, 공격 속도 +10%',
        modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.6 }, { stat: 'attackCooldown', op: 'mul', value: -0.1 }] },
      { id: 'artillery', name: '포격', description: '사거리 +45%, 공격력 +40%, 이동 속도 -40%',
        modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.45 }, { stat: 'attackDamage', op: 'mul', value: 0.4 }, { stat: 'moveSpeed', op: 'mul', value: -0.4 }] },
      { id: 'bulwark', name: '방벽', description: '장갑 +4, 받는 피해 -15%. 둘레(220) 아군이 받는 피해 -20%',
        modifiers: [{ stat: 'armor', op: 'add', value: 4 }, { stat: 'damageTaken', op: 'mul', value: -0.15 }],
        aura: { radius: 220, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.2 }] } },
    ],
  },
  passive: {
    id: 'lnx_arcReactor',
    name: '가슴 반응로',
    description: '강화복이 초당 최대 체력의 0.6%를 스스로 고치고, 모든 스킬 재사용 -8%.',
    modifiers: [{ stat: 'regen', op: 'add', value: 0.006, filter: ME }, { stat: 'skillCooldown', op: 'mul', value: -0.08 }],
  },
  doctrines: [
    { id: 'lnx_docSquad', name: '시제품 보급 교리', unlockLevel: 6,
      description: '가슴 반응로 대신: 레녹스 병력의 공격력 +12%, 최대 체력 +10%.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.12, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.1, filter: MINE }] },
    { id: 'lnx_docShowoff', name: '과시 비행 교리', unlockLevel: 10,
      description: '가슴 반응로 대신: 강화복 이동 속도 +15%, 공격 속도 +15%. 대신 스스로 고치지 않는다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.15, filter: ME }, { stat: 'attackCooldown', op: 'mul', value: -0.15, filter: ME }] },
    { id: 'lnx_docTeam', name: '한 팀 교리', unlockLevel: 15,
      description: '가슴 반응로 대신: 강화복과 병력 모두 받는 피해 -8%, 공격력 +6%.',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.08, filter: ALL }, { stat: 'attackDamage', op: 'mul', value: 0.06, filter: ALL }] },
  ],
  units: [
    {
      id: 'lnx_exo',
      name: '외골격 보병',
      description: '강화복 기술을 덜어 만든 보급형 외골격을 입은 보병. 손목 레이저로 쏜다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 230, armor: 2, moveSpeed: 58, attackDamage: 11, attackCooldown: 0.7, attackRange: 130, sightRange: 260 },
      projectile: { style: 'tracer', speed: 1200, color: '#8ff5e8', trailLength: 8 },
      visual: { hull: 'square', size: 8, turret: { length: 6, width: 2 }, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'lnx_drone',
      name: '정비 드론',
      description: '강화복을 따라다니며 고쳐 주는 작은 드론. 레녹스가 이름을 하나씩 붙여 줬다.',
      side: 'player',
      tags: ['drone', 'light', 'support'],
      cost: { alloy: 75, ether: 15 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 150, armor: 0, moveSpeed: 70, attackDamage: 3, attackCooldown: 1, attackRange: 120, healPerSecond: 13, healRange: 150, sightRange: 260 },
      projectile: { style: 'bullet', speed: 600, color: '#8ff5e8', trailLength: 4 },
      visual: { hull: 'circle', size: 7, locomotion: 'hover' },
      role: 'back',
      maxActive: 4,
    },
    {
      id: 'lnx_lancer',
      name: '미사일 포대',
      description: '어깨 미사일 기술을 바퀴 달린 포대에 얹었다. 멀리서 작은 미사일을 퍼붓는다.',
      side: 'player',
      tags: ['vehicle', 'siege'],
      cost: { alloy: 120, ether: 25 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 320, armor: 2, moveSpeed: 48, attackDamage: 26, attackCooldown: 2, attackRange: 270, sightRange: 310 },
      projectile: { style: 'missile', speed: 460, color: '#9ff', trailLength: 12, splashRadius: 38 },
      visual: { hull: 'hexagon', size: 11, turret: { length: 10, width: 4 }, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'lnx_dive',
      name: '추진 강하',
      description: '강화복이 지정한 곳으로 날아가 내려찍는다. 바위·절벽을 만나면 그 앞에서 내려앉는다. 강화복 곁에서만 쓸 수 있다.',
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
      description: '가슴 반응로의 힘을 한 줄기 광선으로 쏜다(3초). 강화복 곁에서만 쓸 수 있다.',
      cooldown: 40,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'line', width: 56, length: 420 },
      effects: [{ kind: 'beam', width: 56, length: 420, damagePerSecond: 90, duration: 3 }],
      fx: { shake: 0.15, flash: true, particles: 'energy', color: '#8ff5e8' },
      glyph: '◉',
    },
    {
      id: 'lnx_swarm',
      name: '어깨 미사일 일제 사격',
      description: '어깨에서 작은 미사일 14발을 구역에 흩뿌린다. 강화복 곁에서만 쓸 수 있다.',
      cooldown: 60,
      etherCost: 40,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'bombardment', shells: 14, interval: 0.12, spread: 170, shellRadius: 42, damagePerShell: 48 }],
      fx: { shake: 0.25, particles: 'sparks', color: '#9ff' },
      glyph: '⁂',
    },
  ],
  deputy: {
    passive: {
      id: 'lnx_deputyPatch',
      name: '원격 펌웨어 갱신',
      description: '모든 아군 기계·드론 병력의 공격 속도 +4%.',
      modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.04, filter: { tagsAny: ['mech', 'drone'] } }],
    },
    skill: {
      id: 'lnx_deputyStrike',
      name: '무인 강화복 낙하',
      description: '빈 강화복 한 벌을 원격으로 날려 지정 구역에 들이박는다.',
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
      description: '강화복 공격력이 랭크마다 10%, 최대 체력이 8% 늘어난다. (레녹스 전용)',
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
