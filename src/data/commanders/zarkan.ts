import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 자르칸 — 군체(공생) 기원의 영웅형 사령관 (4.77). 맨주먹의 투사.
 * 정체성: 군체 동굴 지하 투기장에서 자란 격투가. 군체 짐승과 맨손으로 싸우다 공생체 「혹」이 양팔에 들러붙어
 *   주먹이 갑각 손마디가 되었다. 더 센 상대가 있다는 말에 개척 전선으로 왔다. 호쾌하고 잘 웃고, 강한 적을 보면 신난다.
 *  - 평타는 빠른 주먹. 맞힐 때마다 투지가 쌓여(최대 50) 주먹이 빨라지고, 4번째 주먹마다 어퍼컷으로 띄워 기절시킨다.
 *  - 고유 장치 '잡아 던지기': 곁의 가장 큰 적을 잡아 적이 몰린 쪽으로 던진다. 보스는 못 던지고 메친다.
 *  - 진화: 2단계 잔주먹(어퍼컷이 3번째마다) → 3단계 권풍(주먹마다 맞은 적 뒤로 충격파).
 *  - 궁극기 '대맥동': 혹이 모아 둔 생체 에너지를 심장 박동처럼 한꺼번에 터뜨리는 일격. 투지가 많을수록 세다.
 * 병력은 투기장에서 함께 자란 수련생·투척꾼·씨름꾼, 그리고 길들인 투기장 짐승 무쇠턱. 모두 생체라 스스로 아문다.
 */
const HERO = 'zrk_hero';
const IDS = ['zrk_novice', 'zrk_spiker', 'zrk_wrestler', 'zrk_ironjaw'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const ALL: UnitFilter = { unitIds: [...IDS, HERO] };
const CRIMSON = '#ff4d5e';

const commander: CommanderDef = {
  id: 'zarkan',
  name: '자르칸',
  title: '맨주먹의 투사',
  origin: '공생',
  description: '“하하! 더 센 놈은 어디 있지?” 군체 동굴 지하 투기장에서 자란 격투가. 맨손으로 군체 짐승과 싸우다 공생체 「혹」이 양팔에 들러붙어, 주먹이 갑각 손마디가 되었습니다. 때릴수록 투지가 끓어올라 주먹이 빨라지고, 네 번째 주먹마다 적을 띄워 올립니다. 큰 적은 잡아서 적 무리 한가운데로 던져 버립니다.',
  themeColor: CRIMSON,
  order: 29,
  startingSquad: [{ unitId: 'zrk_novice', count: 3 }],
  hero: {
    callName: '자르칸',
    unit: {
      id: HERO,
      name: '맨주먹의 투사 자르칸',
      description: '갑각 손마디가 된 두 주먹으로 빠르게 칩니다. 맞힐 때마다 투지가 쌓여 주먹이 빨라지고(투지 10마다 공격 속도 +4%), 네 번째 주먹은 어퍼컷으로 적을 띄워 잠깐 기절시킵니다. 단계가 오르면 어퍼컷이 잦아지고, 끝내는 주먹 바람이 맞은 적 뒤까지 닿습니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['infantry', 'bio'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1920, armor: 4, moveSpeed: 78, attackDamage: 31, attackCooldown: 0.6, attackRange: 40, sightRange: 320 },
      projectile: { style: 'tracer', speed: 0, color: CRIMSON, cleave: { radius: 58, arc: 40 } },
      visual: { hull: 'chevron', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    respawnSec: 40,
    castRange: 420,
    rankKills: [5, 12, 23, 38, 57],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.06 }, { stat: 'attackDamage', op: 'mul', value: 0.07 }],
    evolve: [
      { atTier: 2, name: '잔주먹', description: '주먹을 더 잘게 끊어 칩니다. 어퍼컷이 네 번째 대신 세 번째 주먹마다 나갑니다.' },
      { atTier: 3, name: '권풍', description: '주먹 바람이 맞은 적을 뚫고 나갑니다. 주먹마다 맞은 적 바로 뒤(반경 60)에 충격파가 튀어 주먹 피해의 절반을 줍니다.' },
    ],
    lines: {
      boss: {
        default: '하하! 드디어 큰 놈이다. 기다리고 있었다고!',
        en_bossTrain: '쇳덩이 뱀이라! 대가리부터 붙잡아 주지!',
        en_juggernaut: '벽 부수는 놈이라고? 좋아, 누가 더 단단한지 보자!',
        en_hiveMother: '어미 짐승이군. 투기장에서 네 새끼들이랑 많이 놀았다!',
        en_archon: '막 뒤에 숨는 놈이냐? 주먹으로 두드리면 열린다!',
        en_abyss: '바다 밑에서 기어 올라왔구나. 육지 싸움은 내 쪽이 한 수 위다!',
        en_cradle: '오래 버틴 배로군. 존경한다. 그래도 봐주지는 않는다!',
        en_agwi: '저게 아귀냐! 하하, 평생 찾던 상대다!',
      },
      tier: ['몸이 풀린다. 이제 시작이다!', '주먹이 가벼워. 더, 더 빨리!', '혹이 노래한다! 바람까지 때려 주마!'],
    },
  },
  ultimate: {
    name: '대맥동',
    description: '두 팔의 혹이 모아 둔 생체 에너지를 거대한 심장 박동처럼 한꺼번에 터뜨립니다. 자르칸이 곁(260)의 가장 강한 적(보스 > 중장갑 > 장갑 > 체력 큰 적)을 노려 1.2초 동안 기를 모으고(받는 피해 -60%, 밀리거나 기절하지 않음), 일격을 꽂습니다. 노린 적에게 3000, 주변(220)의 적에게 700(가장자리로 갈수록 절반까지)을 주고 바깥으로 밀어냅니다. 일격으로 깎은 체력의 30%를 자르칸이 빨아들여 회복합니다(흡혈). 투지 1마다 피해 +2%(투지 50이면 2배), 쓰면 투지가 0이 됩니다. 보스에게는 피해가 70%만 들어갑니다. 자르칸이 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'global' },
    atHero: true,
    effects: [],
    special: { kind: 'heartbeat', charge: 1.2, guard: 0.6, pickRadius: 260, damage: 3000, radius: 220, splash: 700, push: 90, furyBonus: 0.02, bossMul: 0.7 },
    fx: { shake: 0.15, particles: 'energy', color: CRIMSON },
  },
  mechanic: {
    type: 'brawl',
    name: '잡아 던지기',
    description: '누르면 자르칸 곁의 가장 큰 적(보스 제외)을 붙잡아, 적이 가장 많이 모인 쪽으로 던집니다. 떨어진 곳 주변(120)의 적은 피해 200을 받고 1.5초 동안 기절합니다. 곁에 보스만 있으면 던지는 대신 그 자리에 메쳐 피해 450을 줍니다. 재사용 대기 시간은 25초입니다. 자르칸이 주먹으로 적을 맞힐 때마다 투지가 1씩 쌓입니다(최대 50, 4초 동안 때리지 못하면 줄어듦). 투지 10마다 공격 속도가 4% 빨라집니다.',
    heroId: HERO,
    furyMax: 50,
    decayAfter: 4,
    decayRate: 6,
    furyStep: 10,
    furySpeed: 0.04,
    comboEvery: 4,
    comboFast: 3,
    uppercutMul: 2.5,
    uppercutStun: 0.5,
    waveRadius: 60,
    waveMul: 0.5,
    cooldown: 25,
    grabRange: 90,
    throwDist: 240,
    throwRadius: 120,
    throwDamage: 200,
    throwStun: 1.5,
    slamDamage: 450,
    slamStun: 0.6,
  },
  passive: {
    id: 'zrk_pulse',
    name: '혹의 맥박',
    description: '자르칸의 공격력이 8% 늘어납니다. 자르칸과 병력 모두 초당 최대 체력의 0.5%를 스스로 회복합니다.',
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, { stat: 'regen', op: 'add', value: 0.005, filter: ALL }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 싸우는 방식이 바뀐다 (규칙은 engine/zarkanDoc.ts, id 로 갈라 넣는다)
    { id: 'zrk_docDojo', name: '맞받아치기', unlockLevel: 6,
      description: '혹의 맥박 대신: 투지가 맞을 때도 쌓입니다(적에게 맞으면 +1, 잇달아 맞아도 0.2초에 한 번까지). 그 대신 투지가 공격 속도를 올리지 않고, 투지 10마다 자르칸이 받는 피해가 6% 줄어듭니다(투지 50이면 -30%). 어퍼컷을 맞은 적과 곁(120)의 적은 3초 동안 자르칸만 노립니다(보스 제외).',
      modifiers: [] },
    { id: 'zrk_docBlood', name: '투지 폭발', unlockLevel: 10,
      description: '혹의 맥박 대신: 투지가 20과 40에 이를 때마다 자동으로 터집니다. 주변(150)의 적이 자르칸 공격력의 5배 피해를 받고 1초 기절하며(보스는 더 짧게) 밀려납니다. 터지고 나면 6초 동안 폭주해 공격 속도가 40%, 이동 속도가 20% 빨라집니다. 투지는 그대로 남지만, 4초 못 때리면 줄어드니 쉬지 않고 싸워야 다시 터집니다.',
      modifiers: [] },
    { id: 'zrk_docArena', name: '제자 가르치기', unlockLevel: 15,
      description: '혹의 맥박 대신: 자르칸 곁(280)의 수련생·씨름꾼·무쇠턱도 주먹을 세어 네 번째마다 어퍼컷을 날립니다(피해 2배, 0.4초 기절, 보스는 짧게). 가르치느라 자르칸 공격력은 10% 줄어듭니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: -0.1, filter: ME }] },
  ],
  units: [
    {
      id: 'zrk_novice',
      name: '혹주먹 수련생',
      description: '투기장에서 자르칸을 보고 자란 젊은 격투가들. 작은 혹이 붙은 주먹으로 빠르게 칩니다. 값이 싸서 앞줄을 채우기 좋습니다.',
      side: 'player',
      tags: ['infantry', 'bio', 'light'],
      cost: { alloy: 50, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 270, armor: 1, moveSpeed: 68, attackDamage: 16, attackCooldown: 0.75, attackRange: 34, sightRange: 240 },
      projectile: { style: 'tracer', speed: 0, color: CRIMSON, cleave: { radius: 32, arc: 30 } },
      visual: { hull: 'triangle', size: 7, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'zrk_spiker',
      name: '뼈가시 투척꾼',
      description: '팔에 붙은 혹에서 뼈 가시를 뽑아 던지는 투척꾼. 주먹이 닿지 않는 먼 적을 맡습니다.',
      side: 'player',
      tags: ['infantry', 'bio', 'light'],
      cost: { alloy: 70, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 195, armor: 0, moveSpeed: 62, attackDamage: 22, attackCooldown: 1.1, attackRange: 230, sightRange: 300 },
      projectile: { style: 'tracer', speed: 560, color: '#ffb0b8', trailLength: 10 },
      visual: { hull: 'triangle', size: 7, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'zrk_wrestler',
      name: '갑각 씨름꾼',
      description: '온몸을 갑각으로 덮은 덩치 큰 씨름꾼. 붙잡고 메치며 버팁니다. 맞은 적은 3초 동안 씨름꾼만 노립니다(도발, 보스 제외).',
      side: 'player',
      tags: ['infantry', 'bio', 'armored'],
      cost: { alloy: 125, ether: 10 },
      buildTime: 7,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 920, armor: 5, moveSpeed: 52, attackDamage: 29, attackCooldown: 1.2, attackRange: 38, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: CRIMSON, cleave: { radius: 42, arc: 40 }, taunt: 3 },
      visual: { hull: 'square', size: 10, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'zrk_ironjaw',
      name: '투기장 짐승 「무쇠턱」',
      description: '투기장에서 자르칸에게 진 뒤 그를 따르게 된 군체 짐승. 쇠처럼 단단한 턱으로 들이받아 적을 밀어냅니다. 한 번에 한 마리만 부릴 수 있습니다.',
      side: 'player',
      tags: ['bio', 'heavy', 'armored'],
      cost: { alloy: 260, ether: 60 },
      buildTime: 14,
      unlockLevel: 5,
      deployMode: 'factory',
      maxActive: 1,
      stats: { maxHp: 2130, armor: 6, moveSpeed: 60, attackDamage: 52, attackCooldown: 1.6, attackRange: 40, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: '#c9a7a0', cleave: { radius: 54, arc: 50 }, knock: 60 },
      visual: { hull: 'hexagon', size: 15, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'zrk_stomp',
      name: '진각',
      description: '자르칸이 발을 힘껏 굴러 주변(130)의 땅을 울립니다. 안의 적은 피해 140을 받고 0.8초 동안 기절합니다(보스는 더 짧게). 조준 없이 바로 씁니다.',
      cooldown: 14,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'global' },
      fromHero: true,
      effects: [
        { kind: 'damageArea', radius: 130, damage: 140, delay: 0.1 },
        { kind: 'shove', radius: 130, distance: 20, stun: 0.8, delay: 0.1 },
      ],
      fx: { shake: 0.3, particles: 'debris', color: CRIMSON },
      glyph: '⤓',
    },
    {
      id: 'zrk_palm',
      name: '장풍',
      description: '두 손바닥을 앞으로 내질러 누른 쪽으로 충격파를 날립니다(폭 110, 길이 260). 닿은 적은 피해를 받고 멀리(90) 밀려납니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'line', width: 110, length: 260 },
      fromHero: true,
      effects: [{ kind: 'beam', width: 110, length: 260, damagePerSecond: 400, duration: 0.3, wave: true, push: 90 }],
      fx: { shake: 0.2, particles: 'energy', color: CRIMSON },
      glyph: '✋',
    },
    {
      id: 'zrk_boil',
      name: '끓는 피',
      description: '혹이 피를 끓여 올립니다. 6초 동안 자르칸의 공격 속도 +35%, 흡혈 +20%p(깎은 체력의 20%를 되찾음). 조준 없이 바로 씁니다.',
      cooldown: 28,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      fromHero: true,
      effects: [{ kind: 'buff', duration: 6, radius: 60, modifiers: [
        { stat: 'attackCooldown', op: 'mul', value: -0.26, filter: ME },
        { stat: 'lifesteal', op: 'add', value: 0.2, filter: ME },
      ] }],
      fx: { shake: 0.1, particles: 'energy', color: CRIMSON },
      glyph: '♥',
    },
  ],
  deputy: {
    passive: {
      id: 'zrk_deputyGrit',
      name: '투기장 근성',
      description: '모든 아군 병력의 최대 체력이 3% 늘어납니다. 생체 병력은 6% 더 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'maxHp', op: 'mul', value: 0.06, filter: { tagsAny: ['bio'] } }],
    },
    skill: {
      id: 'zrk_deputyStomp',
      name: '먼 진각',
      description: '자르칸이 멀리서 달려와 땅을 굴러 지정한 곳 주변(100)의 적에게 피해 110을 주고 0.6초 동안 기절시킵니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'damageArea', radius: 100, damage: 110, delay: 0.3 }, { kind: 'shove', radius: 100, distance: 15, stun: 0.6, delay: 0.3 }],
      fx: { shake: 0.25, particles: 'debris', color: CRIMSON },
      glyph: '⤓',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_zrkKnuckle',
      name: '손마디 갑각 단련',
      description: '자르칸 공격력이 랭크마다 10%, 최대 체력이 8% 늘어납니다. (자르칸 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '✊',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'zrk_novice' }, { type: 'unlockUnit', unitId: 'zrk_spiker' }, { type: 'unlockSkill', skillId: 'zrk_stomp' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '자르칸 최대 체력 +8%' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'zrk_wrestler' }, { type: 'unlockSkill', skillId: 'zrk_palm' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'zrk_boil' },
      { type: 'skillTweak', skillId: 'zrk_stomp', effectScale: 1.2, label: '진각 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'unlockUnit', unitId: 'zrk_ironjaw' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '자르칸 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['zrk_spiker'] } }, label: '뼈가시 투척꾼 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '자르칸 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'zrk_stomp', cooldownMul: 0.8, label: '진각 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '자르칸 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: ME }, label: '자르칸 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'zrk_palm', effectScale: 1.25, label: '장풍 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '자르칸 공격력 +8%' },
      { type: 'skillTweak', skillId: 'zrk_boil', cooldownMul: 0.85, label: '끓는 피 재사용 -15%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 자르칸 공격력 +12%' },
      { type: 'skillTweak', skillId: 'zrk_stomp', cooldownMul: 0.75, label: '[극의] 진각 재사용 -25%' },
    ] },
  ],
};

export default commander;
