import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 브란 — 고철 기원 둘째 사령관, 첫 영웅형 사령관 (4.28.0 시제품).
 * 정체성: 사령관 본인이 폐기장에서 끌어낸 거대 보행기 '무쇠 어미'를 몰고 전선 한복판에 선다.
 *  - 전투가 시작되면 기지 앞에 거신이 나온다. 쓰러져도 패배가 아니고, 잠시 뒤 기지에서 다시 나온다.
 *  - 주력 스킬은 거신 곁(420)에서만 쓸 수 있다. 거신이 쓰러져 있으면 못 쓴다.
 *  - 거신이 직접 잡은 적 수로 그 판 안에서 단계가 오른다(5.12: 5·12·23·38·57). 단계마다 체력·공격력 +8%.
 * 병력은 거신을 받치는 값싼 보조 위주: 많이 뽑는 맛보다 "주인공 하나를 지키고 키우는" 맛.
 */
const HERO = 'brn_colossus';
const IDS = ['brn_rigger', 'brn_tinker', 'brn_scout', 'brn_mortar'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const ALL: UnitFilter = { unitIds: [...IDS, HERO] };

const commander: CommanderDef = {
  id: 'bran',
  name: '브란',
  title: '거신 조종사',
  origin: '고철',
  description: '폐기장 깊은 곳에 묻혀 있던 굴착 보행기를 혼자 되살려 몰고 다니는 조종사. 사령실 대신 거신의 조종석에서 지휘합니다.',
  themeColor: '#e8b04a',
  order: 20,
  startingSquad: [{ unitId: 'brn_rigger', count: 4 }],
  hero: {
    unit: {
      id: HERO,
      name: "거신 '무쇠 어미'",
      description: '브란이 직접 모는 거대 굴착 보행기. 쓰러져도 잠시 뒤 기지에서 다시 일어섭니다. 적을 잡을수록 그 판 안에서 강해집니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 3060, armor: 6, moveSpeed: 52, attackDamage: 62, attackCooldown: 1.05, attackRange: 170, sightRange: 330, healPerSecond: 0 },
      projectile: { style: 'shell', speed: 560, color: '#ffc861', trailLength: 12, splashRadius: 48 },
      visual: { hull: 'square', size: 26, turret: { length: 18, width: 7 }, locomotion: 'legs' },
      role: 'front',
    },
    respawnSec: 60,
    castRange: 420,
    rankKills: [5, 12, 23, 38, 57],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.08 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
    lines: {
      boss: {
        default: '큰 놈이군. 무쇠 어미도 덩치라면 안 진다.',
        en_bossTrain: '열차라고? 선로째 뜯어서 고철로 팔아 주지.',
        en_juggernaut: '파성기라… 누가 더 단단한지 부딪쳐 보자고.',
        en_hiveMother: '새끼 낳는 속도보다 밟는 속도가 빠를걸.',
        en_archon: '보호막이 두껍다고? 어미 다리는 더 두꺼워.',
        en_abyss: '바다 밑에서 기어 나왔으면 다시 돌려보내 줘야지.',
        en_cradle: '첫 배의 두뇌라… 너도 결국 고철이야. 고철은 내 전문이지.',
      },
      tier: ['어미가 몸이 풀렸다.', '엔진 온도 좋고. 이제 진짜 시작이다.', '폐기장 최고의 고철이 누군지 보여 주지!'],
    },
  },
  ultimate: {
    name: '무쇠 어미 폭주',
    description: "거신 '무쇠 어미'가 15초 동안 한층 크게 부풀어 달아오릅니다. 빨라지고(이동 +50%) 강해지며(공격력 +40%) 받는 피해가 35% 줄어듭니다. 0.5초마다 닿은 적을 밟아 피해 55를 주고 밀쳐 냅니다(보스·건물은 밀리지 않음). 거신이 살아 있어야 쓸 수 있습니다.",
    targeting: { type: 'global' },
    atHero: true,
    effects: [
      { kind: 'buff', duration: 15, radius: 60, modifiers: [
        { stat: 'moveSpeed', op: 'mul', value: 0.5, filter: ME },
        { stat: 'attackDamage', op: 'mul', value: 0.4, filter: ME },
        { stat: 'damageTaken', op: 'mul', value: -0.35, filter: ME },
      ] },
    ],
    special: { kind: 'rampage', duration: 15, grow: 1.7, reach: 30, interval: 0.5, damage: 55, push: 70 },
    fx: { shake: 0.6, flash: true, particles: 'debris', color: '#ff9a3c' },
  },
  mechanic: {
    type: 'scrapGrab',
    name: '고철 집게',
    description: "거신 '무쇠 어미' 곁(420)에서 부서진 적과 내 기계는 고철 더미로 남습니다(30초 뒤 녹슮). 누르면 거신이 둘레(300)의 더미를 집게로 끌어와 몸에 덧댑니다. 무게 1마다(보통 1, 장갑 2, 중장갑 3) 최대 체력 4%만큼의 보호막을 20초 동안(최대 40%), 공격력 +3%를 10초 동안(최대 +30%) 얻습니다. 대기 25초.",
    heroId: HERO, recharge: 25, dropRadius: 420, pickRadius: 300, scrapLife: 30,
    shieldPer: 0.04, shieldCap: 0.4, shieldTime: 20, damagePer: 0.03, damageCap: 0.3, damageTime: 10,
  },
  passive: {
    id: 'brn_pilotLink',
    name: '조종석 직결',
    description: '거신이 받는 피해가 10% 줄어듭니다. 거신이 초당 최대 체력의 0.5%를 스스로 회복합니다.',
    modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.1, filter: ME }, { stat: 'regen', op: 'add', value: 0.005, filter: ME }],
  },
  doctrines: [
    // 5.29 교리 개편: 수치 대신 거신을 쓰는 방식이 바뀐다 (규칙은 engine/branDoc.ts)
    { id: 'brn_docCrew', name: '짓밟기 교리', unlockLevel: 6,
      description: '조종석 직결 대신: 걷는 거신이 발밑의 작은 적(보스·건물·중장갑·비행 제외)을 밟아 40 피해를 주고 0.6초 넘어뜨리며 밀어 냅니다. 싸우는 중 곁에 작은 적이 2기 이상 모이면 4초마다 그쪽으로 크게 내디디며 길 위의 적을 모두 밟습니다.',
      modifiers: [] },
    { id: 'brn_docRampage', name: '긴급 탈출 교리', unlockLevel: 10,
      description: '조종석 직결 대신: 거신이 쓰러지면 브란이 조종석에서 튀어나와 기지로 달립니다(체력 380, 싸우지 못함). 기지에 닿거나 12초 버티면 거신의 남은 부활 대기가 65% 줄어듭니다. 도중에 쓰러지면 평소대로 기다립니다.',
      modifiers: [] },
    { id: 'brn_docBond', name: '어미의 방패 교리', unlockLevel: 15,
      description: '조종석 직결 대신: 거신 주변(230) 안의 내 병력이 받는 피해 30%를 거신이 대신 받습니다(거신 장갑은 통하지 않음). 그 대신 거신의 최대 체력이 12% 늘어납니다. 거신 곁에 병력을 모아 싸우세요.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.12, filter: ME }] },
  ],
  units: [
    {
      id: 'brn_rigger',
      name: '굴착 인부',
      description: '거신 곁을 따라다니는 값싼 인부 보병. 짧은 못총으로 거신의 발치를 지킵니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 45, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 240, armor: 1, moveSpeed: 56, attackDamage: 12, attackCooldown: 0.65, attackRange: 105, sightRange: 240 },
      projectile: { style: 'bullet', speed: 650, color: '#ffd08a', trailLength: 6 },
      visual: { hull: 'square', size: 8, turret: { length: 6, width: 2 }, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'brn_tinker',
      name: '땜장이 드론',
      description: '거신 주변을 떠다니며 용접 불꽃으로 기계를 고치는 작은 드론. 싸우지는 못합니다.',
      side: 'player',
      tags: ['drone', 'light', 'support'],
      cost: { alloy: 70, ether: 10 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 190, armor: 0, moveSpeed: 62, attackDamage: 5, attackCooldown: 1, attackRange: 120, healPerSecond: 14, healRange: 150, sightRange: 260 },
      projectile: { style: 'bullet', speed: 600, color: '#ffd08a', trailLength: 4 },
      visual: { hull: 'circle', size: 7, locomotion: 'hover' },
      role: 'back',
      maxActive: 4,
    },
    {
      id: 'brn_scout',
      name: '정찰 바이크',
      description: '거신의 눈이 되어 주는 빠른 바이크. 멀리 보고 가볍게 쏩니다.',
      side: 'player',
      tags: ['vehicle', 'light'],
      cost: { alloy: 65, ether: 0 },
      buildTime: 5,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 280, armor: 1, moveSpeed: 92, attackDamage: 10, attackCooldown: 0.4, attackRange: 150, sightRange: 380 },
      projectile: { style: 'tracer', speed: 820, color: '#ffd08a', trailLength: 8 },
      visual: { hull: 'capsule', size: 10, turret: { length: 7, width: 2 }, locomotion: 'wheels' },
      role: 'front',
    },
    {
      id: 'brn_mortar',
      name: '견인 박격포',
      description: '인부들이 끌고 다니는 고철 박격포. 거신이 붙잡아 둔 적 무리 위로 포탄을 떨굽니다.',
      side: 'player',
      tags: ['vehicle', 'light', 'siege'],
      cost: { alloy: 110, ether: 15 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 350, armor: 1, moveSpeed: 44, attackDamage: 33, attackCooldown: 2.2, attackRange: 260, sightRange: 300 },
      projectile: { style: 'shell', speed: 420, color: '#ffb347', trailLength: 10, splashRadius: 40 },
      visual: { hull: 'hexagon', size: 11, turret: { length: 12, width: 3 }, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'brn_stomp',
      name: '내려찍기',
      description: '거신이 굴착 팔로 땅을 내려찍어 주변(120)의 적에게 피해 150을 줍니다. 거신 곁에서만 쓸 수 있습니다.',
      cooldown: 22,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'damageArea', radius: 120, damage: 150, delay: 0.25 }],
      fx: { shake: 0.35, particles: 'debris', color: '#e8b04a' },
      glyph: '⤓',
    },
    {
      id: 'brn_furnace',
      name: '용광로 분사',
      description: '거신이 누른 쪽으로 녹은 쇳물을 길게 뿜습니다(4초). 걸으면서도 뿜습니다.',
      cooldown: 45,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'line', width: 90, length: 400 },
      fromHero: true, // 5.118 누른 자리가 아니라 거신 몸에서 나간다
      effects: [{ kind: 'beam', width: 90, length: 400, damagePerSecond: 90, duration: 4 }],
      fx: { shake: 0.15, particles: 'sparks', color: '#ff8a3d' },
      glyph: '≋',
    },
    {
      id: 'brn_overdrive',
      name: '과부하 가동',
      description: '거신과 브란 병력의 공격력이 25% 늘고 받는 피해가 20% 줄어듭니다. 10초 동안 이어집니다. 거신이 쓰러져 있어도 쓸 수 있습니다.',
      cooldown: 80,
      etherCost: 45,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{
        kind: 'buff', duration: 10,
        modifiers: [
          { stat: 'attackDamage', op: 'mul', value: 0.25, filter: ALL },
          { stat: 'damageTaken', op: 'mul', value: -0.2, filter: ALL },
        ],
      }],
      fx: { shake: 0.2, flash: true, particles: 'energy', color: '#ffc861' },
      glyph: '⚙',
    },
  ],
  deputy: {
    passive: {
      id: 'brn_deputyRig',
      name: '굴착 장비 지원',
      description: '모든 아군 병력의 최대 체력이 3% 늘어납니다. 기계·차량 병력은 6% 더 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'maxHp', op: 'mul', value: 0.06, filter: { tagsAny: ['mech', 'vehicle'] } }],
    },
    skill: {
      id: 'brn_deputyStomp',
      name: '원격 굴착 폭파',
      description: '지정한 곳에 굴착용 폭약을 터뜨려 주변(110)의 적에게 피해 120을 줍니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'damageArea', radius: 110, damage: 120, delay: 0.4 }],
      fx: { shake: 0.25, particles: 'debris', color: '#e8b04a' },
      glyph: '⤓',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_colossusPlating',
      name: '거신 증가 장갑',
      description: '거신의 장갑이 랭크마다 2, 최대 체력이 10% 늘어납니다. (브란 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 160, ether: 20 }, { alloy: 260, ether: 35 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'armor', op: 'add', value: 2, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.1, filter: ME }],
      glyph: '⬓',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'brn_rigger' }, { type: 'unlockUnit', unitId: 'brn_tinker' }, { type: 'unlockSkill', skillId: 'brn_stomp' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'brn_scout' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '거신 최대 체력 +8%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'brn_mortar' }, { type: 'unlockSkill', skillId: 'brn_furnace' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'brn_overdrive' },
      { type: 'skillTweak', skillId: 'brn_stomp', effectScale: 1.2, label: '내려찍기 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '거신 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'healPerSecond', op: 'mul', value: 0.25, filter: { unitIds: ['brn_tinker'] } }, label: '땜장이 드론 수리량 +25%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '거신 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'brn_stomp', cooldownMul: 0.8, label: '내려찍기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '브란 보조 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: ME }, label: '거신 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'brn_furnace', effectScale: 1.25, label: '용광로 분사 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: ME }, label: '거신 사거리 +10%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 거신 공격력 +12%' },
      { type: 'skillTweak', skillId: 'brn_overdrive', cooldownMul: 0.75, label: '[극의] 과부하 가동 재사용 -25%' },
    ] },
  ],
};

export default commander;
