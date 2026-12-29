import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 벨로 — 항성 기원, 달군 대검을 들고 직접 싸우는 결투 기사 (4.47).
 * 정체성: 태양족 함대의 의전 기사였으나 의식용 대검으로 실제 전장을 지킨 첫 기사. 40대 후반, 말수가 적다.
 *  - 평타는 앞쪽 반원을 휩쓰는 근접 베기. 벤 만큼 체력을 되찾는다(흡혈).
 *  - 고유 장치 '결투 선포': 버튼 한 번으로 곁의 가장 강한 적과 결투. 이기면 회복·대기시간 반환·곁 아군 사기 상승.
 *  - 체력이 25% 아래로 처음 떨어지면 대검을 땅에 꽂고 3초 버틴다(무적, 한 목숨에 한 번).
 *  - 쓰러져도 패배가 아니고, 잠시 뒤 기지에서 다시 나온다.
 * 병력은 기사를 따르는 시종·궁수·기병. 근접 기사가 못 하는 원거리를 궁수가 메운다.
 */
const HERO = 'vlo_knight';
const IDS = ['vlo_squire', 'vlo_archer', 'vlo_rider'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const EMBER = '#ffb347';

const commander: CommanderDef = {
  id: 'velo',
  name: '벨로',
  title: '태양족 결투 기사',
  origin: '항성',
  description: '“…….” 태양족 함대의 의전 기사 카르 벨로. 행사 때만 뽑던 대검을 처음으로 전장에서 뽑았고, 그 뒤로 다시 칼집에 넣지 않았습니다. 명령은 짧고, 가장 큰 적 앞에는 늘 그가 먼저 섭니다.',
  themeColor: EMBER,
  order: 22,
  startingSquad: [{ unitId: 'vlo_squire', count: 3 }],
  hero: {
    callName: '벨로',
    unit: {
      id: HERO,
      name: '결투 기사 벨로',
      description: '달군 쇳덩이 대검을 든 기사. 앞쪽 반원을 휩쓸어 여러 적을 한 번에 베고, 벤 만큼 체력을 회복합니다. 체력이 바닥나기 직전 한 번 3초 동안 버팁니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1890, armor: 6, moveSpeed: 64, attackDamage: 44, attackCooldown: 1.05, attackRange: 44, sightRange: 320, lifesteal: 0.15, lastStand: 3 },
      projectile: { style: 'tracer', speed: 0, color: EMBER, cleave: { radius: 74, arc: 70 } },
      visual: { hull: 'chevron', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    respawnSec: 45,
    castRange: 420,
    rankKills: [5, 12, 23, 38, 57],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.07 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
    lines: {
      boss: {
        default: '……물러서라. 저것은 내 상대로다.',
        en_bossTrain: '쇳덩이 수레라. 베어 보리라.',
        en_juggernaut: '성벽을 부순다 했느냐. 나는 성벽이 아니로다.',
        en_hiveMother: '어미라면 먼저 쓰러져야 하느니.',
        en_archon: '문지기여. 문은 내가 열리라.',
        en_abyss: '……차갑구나. 칼을 더 달구리라.',
        en_cradle: '오래 지켰구나. 이제 쉬거라.',
      },
      tier: ['칼이 달아올랐노라.', '……좋다. 더 오너라.', '태양 앞에 선 자, 남김없이 타리라.'],
    },
  },
  ultimate: {
    name: '항성 낙인',
    description: '벨로가 대검을 땅에 꽂아 주변(210)을 녹은 쇳물 원으로 만듭니다. 10초 동안 안의 적은 초당 76 피해를 받고, 벨로는 흡혈이 35% 늘고 받는 피해가 20% 줄어듭니다. 벨로가 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'global' },
    atHero: true,
    effects: [
      { kind: 'zone', radius: 210, duration: 10, tickInterval: 0.5, damagePerTick: 38 },
      { kind: 'buff', duration: 10, radius: 60, modifiers: [
        { stat: 'lifesteal', op: 'add', value: 0.35, filter: { unitIds: ['vlo_knight'] } },
        { stat: 'damageTaken', op: 'mul', value: -0.2, filter: { unitIds: ['vlo_knight'] } },
      ] },
    ],
    fx: { shake: 0.5, flash: true, particles: 'sparks', color: '#ffb347' },
  },
  mechanic: {
    type: 'duel',
    name: '결투 선포',
    description: '누르면 벨로 곁에서 가장 강한 적(보스 > 중장갑 > 장갑 > 체력 큰 적)과 12초 결투. 결투 중 그 적에게 주는 피해 2배, 다른 적에게 받는 피해 절반. 상대를 쓰러뜨리면 체력 30% 회복, 대기시간 절반을 돌려받고, 곁의 아군이 10초 동안 공격 속도가 20% 빨라집니다. 재사용 대기 시간은 45초입니다.',
    heroId: HERO,
    cooldown: 45,
    pickRadius: 260,
    arenaRadius: 150,
    duration: 12,
    partnerMul: 2,
    otherMul: 0.5,
    winHeal: 0.3,
    winRefund: 0.5,
    rallyRadius: 300,
    rally: [{ stat: 'attackCooldown', op: 'mul', value: -0.167 }],
    rallyDuration: 10,
  },
  passive: {
    id: 'vlo_oath',
    name: '기사의 맹세',
    description: '벨로가 받는 피해가 8% 줄고, 벨로 병력의 장갑이 1 늘어납니다.',
    modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.08, filter: ME }, { stat: 'armor', op: 'add', value: 1, filter: MINE }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 「결투 선포」 버튼이 하는 일이 바뀐다 (규칙은 engine/veloDoc.ts, id 로 갈라 넣는다)
    { id: 'vlo_docRetinue', name: '방패 서약 교리', unlockLevel: 6,
      description: '기사의 맹세 대신: 결투 선포가 도발로 바뀝니다. 누르면 벨로 곁(220)의 적(보스 제외)이 모두 5초 동안 벨로만 노리고, 그동안 벨로가 받는 피해가 25% 줄어듭니다. 재사용 대기 시간이 45초에서 40초로 짧아집니다. 그 대신 결투의 이득(상대에게 두 배 피해, 승리 보상)은 없습니다. 벨로가 맞는 동안 병력이 치게 하세요.',
      modifiers: [] },
    { id: 'vlo_docBlade', name: '연속 결투 교리', unlockLevel: 10,
      description: '기사의 맹세 대신: 결투가 12초에서 6초로 짧아집니다. 상대를 쓰러뜨리면 쉬지 않고 곁의 다음 적과 곧바로 결투를 잇고, 이길 때마다 체력 10%를 회복합니다. 그 대신 승리의 큰 회복(30%)·대기시간 반환·사기 상승이 없고, 사슬이 끊기면 30초를 쉽니다.',
      modifiers: [] },
    { id: 'vlo_docOrder', name: '사냥 선포 교리', unlockLevel: 15,
      description: '기사의 맹세 대신: 벨로가 혼자 결투하지 않고, 곁(320)의 가장 센 적에게 12초 동안 낙인을 찍습니다. 낙인 찍힌 적은 내 모든 병력에게 1.5배로 맞고, 그 곁(300)의 내 병력이 모두 그 적을 노립니다. 쓰러뜨리면 곁의 아군 모두 체력 15%를 회복하고 사기가 오릅니다. 그 대신 벨로는 다른 적에게 덜 맞지 않습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'vlo_squire',
      name: '방패 시종',
      description: '큰 방패와 짧은 칼을 든 시종. 벨로 앞에서 맞아 주고, 붙은 적을 벱니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 65, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 365, armor: 3, moveSpeed: 60, attackDamage: 17, attackCooldown: 1, attackRange: 36, sightRange: 240 },
      projectile: { style: 'tracer', speed: 0, color: EMBER, cleave: { radius: 46, arc: 45 } },
      visual: { hull: 'square', size: 8, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'vlo_archer',
      name: '화로 궁수',
      description: '화살촉을 화로에 달궈 쏘는 궁수. 벨로가 닿지 않는 먼 적을 맡습니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 70, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 180, armor: 0, moveSpeed: 58, attackDamage: 19, attackCooldown: 1.1, attackRange: 250, sightRange: 300 },
      projectile: { style: 'bullet', speed: 760, color: '#ff9a3c', trailLength: 12 },
      visual: { hull: 'triangle', size: 7, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'vlo_rider',
      name: '화염 기병',
      description: '달군 창을 든 빠른 기병. 적 대열 옆구리로 파고들어 휩씁니다.',
      side: 'player',
      tags: ['vehicle', 'armored'],
      cost: { alloy: 125, ether: 25 },
      buildTime: 8,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 510, armor: 3, moveSpeed: 92, attackDamage: 33, attackCooldown: 1.2, attackRange: 44, sightRange: 300, lifesteal: 0.08 },
      projectile: { style: 'tracer', speed: 0, color: EMBER, cleave: { radius: 60, arc: 55 } },
      visual: { hull: 'chevron', size: 10, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'vlo_leap',
      name: '돌진 내려찍기',
      description: '벨로가 지정한 곳으로 뛰어들어 대검을 내리찍어 주변(100)의 적에게 피해 140을 줍니다. 바위·절벽을 만나면 그 앞에 내려섭니다. 벨로 곁에서만 쓸 수 있습니다.',
      cooldown: 16,
      etherCost: 20,
      unlockLevel: 1,
      heroLeap: true,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'damageArea', radius: 100, damage: 140, delay: 0.3 }],
      fx: { shake: 0.3, particles: 'debris', color: EMBER },
      glyph: '⇣',
    },
    {
      id: 'vlo_spin',
      name: '회전 베기',
      description: '벨로가 3초 동안 제자리에서 돌며 주변의 적을 계속 벱니다. 도는 동안 벨로가 받는 피해가 30% 줄어듭니다. 조준 없이 바로 씁니다.',
      cooldown: 22,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'global' },
      fromHero: true,
      effects: [
        { kind: 'zone', radius: 95, duration: 3, tickInterval: 0.3, damagePerTick: 26, spin: true },
        { kind: 'buff', modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.3, filter: ME }], duration: 3, radius: 40 },
      ],
      fx: { shake: 0.15, particles: 'sparks', color: EMBER },
      glyph: '↻',
    },
    {
      id: 'vlo_wave',
      name: '열파 검기',
      description: '대검을 크게 휘둘러 누른 쪽으로 뜨거운 초승달 파동을 날립니다. 길이 340 안에서 파동에 닿은 적은 피해 168을 받습니다. 가까이에서 싸우는 벨로가 먼 적을 칠 때 씁니다.',
      cooldown: 30,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'line', width: 90, length: 340 },
      fromHero: true,
      effects: [{ kind: 'beam', width: 90, length: 340, damagePerSecond: 420, duration: 0.4, wave: true }],
      fx: { shake: 0.2, flash: true, particles: 'sparks', color: EMBER },
      glyph: '◗',
    },
  ],
  deputy: {
    passive: {
      id: 'vlo_deputyDrill',
      name: '기사단 교범',
      description: '모든 아군 병력의 공격력이 4% 늘어납니다. 보병은 장갑도 1 오릅니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.04 }, { stat: 'armor', op: 'add', value: 1, filter: { tagsAny: ['infantry'] } }],
    },
    skill: {
      id: 'vlo_deputyWave',
      name: '원격 열파',
      description: '벨로가 멀리서 검기를 날려 지정한 곳 주변(100)의 적에게 피해 125를 줍니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'damageArea', radius: 100, damage: 125, delay: 0.4 }],
      fx: { shake: 0.2, particles: 'sparks', color: EMBER },
      glyph: '◗',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_knightForge',
      name: '대검 다시 벼리기',
      description: '벨로 공격력이 랭크마다 10%, 최대 체력이 8% 늘어납니다. (벨로 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '◗',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'vlo_squire' }, { type: 'unlockUnit', unitId: 'vlo_archer' }, { type: 'unlockSkill', skillId: 'vlo_leap' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '벨로 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'vlo_rider' }, { type: 'unlockSkill', skillId: 'vlo_spin' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'vlo_wave' },
      { type: 'skillTweak', skillId: 'vlo_leap', effectScale: 1.2, label: '돌진 내려찍기 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '벨로 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '벨로 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['vlo_archer'] } }, label: '화로 궁수 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '벨로 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'vlo_leap', cooldownMul: 0.8, label: '돌진 내려찍기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '벨로 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'lifesteal', op: 'add', value: 0.05, filter: ME }, label: '벨로 흡혈 +5%p' },
      { type: 'skillTweak', skillId: 'vlo_spin', effectScale: 1.25, label: '회전 베기 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: ME }, label: '벨로 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'vlo_wave', effectScale: 1.2, label: '열파 검기 피해 +20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 벨로 공격력 +12%' },
      { type: 'skillTweak', skillId: 'vlo_wave', cooldownMul: 0.75, label: '[극의] 열파 검기 재사용 -25%' },
    ] },
  ],
};

export default commander;
