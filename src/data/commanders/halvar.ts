import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 케일 — 서리족의 영웅형 사령관 (4.70). 긴 얼음 창을 든 전사.
 * 정체성: 빙하 위 마을의 마지막 창잡이. 보레아(버티기)·스카디(사냥)·린네아(성소)와 달리 혼자 앞에 나가 찌른다.
 *  - 평타는 긴 창 찌르기: 칼잡이 영웅보다 손이 길고(사거리 70), 맞은 적을 얼려 느리게 한다.
 *  - 고유 장치 '빙창 돌격': 누른 곳까지 창을 앞세우고 내달려, 지나온 길의 적을 꿰고 얼린다 (phaseDash 규칙을 빌려 쓴다).
 *  - 진화: 처치로 단계가 오르면 서리 창끝(더 얼린다, 언 적에게 더 아프다) → 빙하 창술(빠르게, 곁의 적에게도 튄다).
 *  - 궁극기 '유성락': 하늘 높이 뛰어올랐다가 고른 곳에 창을 앞세우고 내려꽂힌다. 둘레를 얼리고 밀쳐 낸다.
 * 병력은 케일의 마을에서 따라나선 창잡이·투창병·방패 전사.
 */
const HERO = 'hlv_hero';
const IDS = ['hlv_spear', 'hlv_javelin', 'hlv_shield'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const ICE = '#7fb0ff';

const commander: CommanderDef = {
  id: 'halvar',
  name: '케일',
  title: '유성의 창',
  origin: '서리',
  description: '“창끝이 닿는 곳까지가 내 마을이다.” 빙하 위 마을의 마지막 창잡이. 사람 키의 두 배나 되는 얼음 창을 들고 맨 앞에서 싸웁니다. 손이 길어 칼잡이보다 먼저 찌르고, 찔린 적은 발이 얼어붙습니다. 위급할 때는 하늘 높이 뛰어올라 유성처럼 내려꽂힙니다.',
  themeColor: ICE,
  order: 25,
  startingSquad: [{ unitId: 'hlv_spear', count: 4 }],
  hero: {
    callName: '케일',
    unit: {
      id: HERO,
      name: '유성의 창 케일',
      description: '긴 얼음 창으로 멀리서 먼저 찌릅니다. 찔린 적은 얼어 느려지고, 창끝이 꿰뚫어 앞쪽의 적 여럿이 함께 맞습니다. 준 피해의 12%만큼 체력을 회복하고, 처음으로 체력이 25% 아래로 떨어지면 2.5초 동안 버텨 냅니다(피해를 받지 않음). 단계가 오르면 얼어붙은 적에게 더 큰 피해를 주고, 끝내는 창을 휘둘러 곁의 적에게도 튀게 합니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 2290, armor: 4, moveSpeed: 88, attackDamage: 42, attackCooldown: 0.7, attackRange: 70, sightRange: 340, chill: 0.2, lastStand: 2.5, lifesteal: 0.12 },
      projectile: { style: 'tracer', speed: 0, color: ICE, cleave: { radius: 60, arc: 36 } },
      visual: { hull: 'triangle', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    respawnSec: 36,
    castRange: 420,
    rankKills: [5, 11, 20, 33, 50],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.06 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
    evolve: [
      { atTier: 2, name: '서리 창끝', description: '찌를 때 더 얼립니다(냉기 +0.1). 느려지거나 언 적에게 주는 피해가 30% 늘어납니다.',
        modifiers: [{ stat: 'chill', op: 'add', value: 0.1 }, { stat: 'shatter', op: 'add', value: 0.3 }] },
      { atTier: 3, name: '빙하 창술', description: '창을 더 빨리 놀립니다(공격 속도 +15%). 찌른 창끝이 곁(150)의 다른 적 1기에게 튑니다(절반 피해).',
        modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.13 }, { stat: 'chain', op: 'add', value: 1 }] },
    ],
    lines: {
      boss: {
        default: '큰 짐승이군. 창이 길어서 다행이다.',
        en_bossTrain: '쇠로 된 뱀. 마디 사이를 찌르면 된다.',
        en_juggernaut: '벽을 부수는 놈. 나는 벽 위로 넘어간다.',
        en_hiveMother: '어미부터 꿴다. 새끼들은 그다음이다.',
        en_archon: '막이 두껍다. 한 점을 계속 찌른다.',
        en_abyss: '바다 밑 것. 얼음 위로 끌어올려 주마.',
        en_cradle: '오래된 배. 우리 마을보다 늙었군.',
      },
      tier: ['창끝에 서리가 앉는다.', '얼음은 한 번 금이 가면 끝이다.', '창이 가볍다. 하늘까지 닿겠다.'],
    },
  },
  ultimate: {
    name: '유성락',
    description: '케일이 하늘 높이 뛰어올랐다가(2.8초, 그동안 맞지 않습니다) 고른 곳에 창을 앞세우고 내려꽂힙니다. 주변(170)의 적에게 피해 420을 주고 2초 동안 얼리며(보스는 짧게, 피해는 절반), 바깥으로 밀쳐 냅니다. 케일은 그 자리에 서서 3초 동안 받는 피해가 50% 줄어듭니다. 케일이 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'point', previewRadius: 170 },
    effects: [],
    special: { kind: 'meteorDive', rise: 2.8, radius: 170, damage: 420, freeze: 2, push: 80, guard: { sec: 3, reduce: 0.5 } },
    fx: { shake: 0.6, flash: true, particles: 'energy', color: ICE },
  },
  mechanic: {
    type: 'phaseDash',
    name: '빙창 돌격',
    description: '충전이 차면(15초) 케일 곁(380 안)의 한 곳을 누릅니다. 케일이 창을 앞세우고 그곳까지 내달려, 지나온 길(폭 60)의 적에게 피해 130을 주고 1.2초 동안 얼립니다(보스는 더 짧게). 내달린 뒤 2.5초 동안 케일이 받는 피해가 40% 줄어듭니다. 막힌 곳 위로는 이동하지 않습니다.',
    heroId: HERO,
    recharge: 15,
    maxDistance: 380,
    width: 60,
    damage: 130,
    stun: 1.2,
    color: ICE,
    chill: true,
    guard: { sec: 2.5, reduce: 0.4 },
  },
  passive: {
    id: 'hlv_reach',
    name: '긴 창',
    description: '케일의 공격력이 10%, 케일 병력의 사거리가 10% 늘어납니다.',
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'attackRange', op: 'mul', value: 0.1, filter: MINE }],
  },
  doctrines: [
    // 셋 다 수정자가 없다: 긴 창이 꺼지고 엔진이 규칙을 바꾼다 (src/engine/halvarDoc.ts)
    { id: 'hlv_docWall', name: '창 울타리 교리', unlockLevel: 6,
      description: '긴 창 대신: 창잡이·방패 전사가 2초 동안 제자리에 서 있으면 창을 땅에 박고 울타리를 칩니다. 울타리를 친 병력은 받는 피해 -20%, 사거리 +30%이고, 곁(100)으로 다가온 적은 창에 걸려 40% 느려집니다. 움직이면 울타리가 풀립니다. 그 대신 케일 공격력 +10%, 병력 사거리 +10%가 없습니다.',
      modifiers: [] },
    { id: 'hlv_docHunt', name: '연속 돌격 교리', unlockLevel: 10,
      description: '긴 창 대신: 빙창 돌격으로 적을 하나라도 쓰러뜨리면 곧바로 다시 충전됩니다(잇달아 3번까지). 그 대신 돌격 충전이 15초 → 20초로 느려지고, 돌격 뒤 받는 피해가 줄지 않습니다. 약한 적 무리를 꿰뚫으며 내달리세요.',
      modifiers: [] },
    { id: 'hlv_docFrost', name: '마을의 부름 교리', unlockLevel: 15,
      description: '긴 창은 그대로: 창잡이를 공장에서 만들 수 없습니다. 그 대신 전투를 열 때 창잡이 4기가 함께 오고, 내 병력이 적을 5기 쓰러뜨릴 때마다 창잡이 3기가, 쓰러뜨리지 못해도 5초마다 1기가 케일 곁으로 달려옵니다(케일이 쓰러져 있으면 기지로, 살아 있는 창잡이 18기까지). 싸울수록 마을 사람들이 모여듭니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'attackRange', op: 'mul', value: 0.1, filter: MINE }] },
  ],
  units: [
    {
      id: 'hlv_spear',
      name: '창잡이',
      description: '케일의 마을에서 따라나선 젊은 창잡이들. 셋이 한 조로 긴 창을 겨누고 앞줄에서 싸웁니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 325, armor: 1, moveSpeed: 66, attackDamage: 17, attackCooldown: 0.9, attackRange: 52, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: ICE, cleave: { radius: 30, arc: 20 } },
      visual: { hull: 'triangle', size: 7, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'hlv_javelin',
      name: '투창병',
      description: '얼음 투창을 멀리 던지는 사냥꾼. 창이 닿지 않는 먼 적을 맡습니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 70, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 235, armor: 0, moveSpeed: 62, attackDamage: 25, attackCooldown: 1.2, attackRange: 230, sightRange: 300 },
      projectile: { style: 'tracer', speed: 560, color: '#d6e8ff', trailLength: 14 },
      visual: { hull: 'triangle', size: 7, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'hlv_shield',
      name: '방패 전사',
      description: '얼음을 덧댄 큰 방패를 든 전사. 앞에서 맞아 주고, 방패 뒤에서 창을 내지릅니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 120, ether: 20 },
      buildTime: 7,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 1070, armor: 4, moveSpeed: 54, attackDamage: 34, attackCooldown: 1.2, attackRange: 50, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: ICE, cleave: { radius: 40, arc: 40 } },
      visual: { hull: 'square', size: 10, locomotion: 'foot' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'hlv_throw',
      name: '빙창 투척',
      description: '케일이 누른 쪽으로 얼음 창을 힘껏 던집니다. 창이 날아간 길(폭 50, 길이 420) 위의 적이 모두 꿰뚫립니다.',
      cooldown: 14,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'line', width: 50, length: 420 },
      fromHero: true,
      effects: [{ kind: 'beam', width: 50, length: 420, damagePerSecond: 420, duration: 0.3, wave: true }],
      fx: { shake: 0.15, flash: true, particles: 'energy', color: ICE },
      glyph: '➶',
    },
    {
      id: 'hlv_sweep',
      name: '서리 휩쓸기',
      description: '고른 곳(반경 120)을 창대로 크게 휩씁니다. 안의 적은 피해 120을 받고 1.5초 동안 얼어붙습니다(보스는 더 짧게). 케일 곁에서만 쓸 수 있습니다.',
      cooldown: 22,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'damageArea', radius: 120, damage: 120, delay: 0.1 }, { kind: 'freeze', radius: 120, seconds: 1.5, delay: 0.1 }],
      fx: { shake: 0.2, particles: 'energy', color: ICE },
      glyph: '◠',
    },
    {
      id: 'hlv_hail',
      name: '고드름 비',
      description: '하늘에 던진 창이 부서져 고른 곳(반경 150)에 고드름 10개가 쏟아집니다. 고드름마다 떨어진 자리(50)에 피해 45를 줍니다.',
      cooldown: 30,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'bombardment', shells: 10, interval: 0.12, spread: 150, shellRadius: 50, damagePerShell: 45 }],
      fx: { shake: 0.25, particles: 'sparks', color: ICE },
      glyph: '⁂',
    },
  ],
  deputy: {
    passive: {
      id: 'hlv_deputyReach',
      name: '창 다루는 법',
      description: '모든 아군 병력의 사거리가 4% 늘어납니다. 보병은 5% 더 늘어납니다.',
      modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.04 }, { stat: 'attackRange', op: 'mul', value: 0.05, filter: { tagsAny: ['infantry'] } }],
    },
    skill: {
      id: 'hlv_deputyThrow',
      name: '먼 빙창',
      description: '케일이 멀리서 얼음 창을 던져 지정한 곳 주변(90)의 적에게 피해 115를 주고 1초 동안 얼립니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'damageArea', radius: 90, damage: 115, delay: 0.3 }, { kind: 'freeze', radius: 90, seconds: 1, delay: 0.3 }],
      fx: { shake: 0.2, particles: 'energy', color: ICE },
      glyph: '➶',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_hlvSpear',
      name: '창날 다시 벼리기',
      description: '케일 공격력이 단계마다 10%, 최대 체력이 8% 늘어납니다. (케일 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '➶',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'hlv_spear' }, { type: 'unlockUnit', unitId: 'hlv_javelin' }, { type: 'unlockSkill', skillId: 'hlv_throw' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '케일 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'hlv_shield' }, { type: 'unlockSkill', skillId: 'hlv_sweep' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'hlv_hail' },
      { type: 'skillTweak', skillId: 'hlv_throw', effectScale: 1.2, label: '빙창 투척 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '케일 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '케일 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['hlv_javelin'] } }, label: '투창병 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '케일 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'hlv_throw', cooldownMul: 0.8, label: '빙창 투척 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '케일 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: ME }, label: '케일 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'hlv_sweep', effectScale: 1.25, label: '서리 휩쓸기 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: ME }, label: '케일 공격 속도 +9%' },
      { type: 'skillTweak', skillId: 'hlv_hail', effectScale: 1.2, label: '고드름 비 피해 +20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 케일 공격력 +12%' },
      { type: 'skillTweak', skillId: 'hlv_throw', cooldownMul: 0.75, label: '[극의] 빙창 투척 재사용 -25%' },
    ] },
  ],
};

export default commander;
