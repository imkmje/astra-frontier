import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 테레스 — 심층족의 영웅형 사령관 (5.14). 칭호 「눈먼 작살잡이」.
 * 정체성: 앞을 보지 못하는 쉰 살의 뼈 작살 사냥꾼. 눈 대신 땅의 떨림으로 겨눈다 ("땅이 말해 준다").
 *  - 평타는 먼 뼈 작살(사거리 260): 같은 적을 잇달아 맞히면 한 발마다 +10%, 최대 +50% (꿰뚫는 집중). 대상을 바꾸면 처음부터.
 *  - 고유 장치 '울림 말뚝': 아군 곁에 뼈 말뚝을 박는다(최대 3개). 말뚝 둘레의 적은 더 아프게 맞고, 숨지 못한다.
 *    테레스는 말뚝 곁의 적을 노릴 때 사거리가 80 더 닿는다.
 *  - 궁극기 '천 길 아래의 화살': 3초 동안 겨눈 뒤, 지도 끝까지 꿰뚫는 한 발을 쏜다.
 * 병력은 굴에서 따라나선 투석병·방패꾼·울림 사냥짐승.
 */
const HERO = 'tr_hero';
const IDS = ['tr_slinger', 'tr_shield', 'tr_beast'];
const MINE: UnitFilter = { unitIds: IDS };
const ME: UnitFilter = { unitIds: [HERO] };
const BONE = '#e2d6b4';
const ECHO = '#8fe0cf';

const commander: CommanderDef = {
  id: 'teres',
  name: '테레스',
  title: '눈먼 작살잡이',
  origin: '심층',
  description: '“보지 않아도 된다. 땅이 말해 준다.” 깊은 굴에서 자란 쉰 살의 사냥꾼. 어릴 때 빛을 잃은 뒤로 땅의 떨림만으로 짐승을 쫓아 왔습니다. 뼈 작살 한 자루로 아주 먼 적을 맞히고, 같은 적을 잇달아 맞힐수록 더 깊이 박힙니다. 땅에 울림 말뚝을 박아 숨은 것을 끌어내고, 때가 오면 천 길 아래까지 닿는 한 발을 쏩니다.',
  themeColor: ECHO,
  order: 35,
  startingSquad: [{ unitId: 'tr_slinger', count: 3 }, { unitId: 'tr_shield', count: 1 }],
  hero: {
    callName: '테레스',
    unit: {
      id: HERO,
      name: '눈먼 작살잡이 테레스',
      description: '뼈 작살을 아주 멀리(260) 던집니다. 같은 적을 잇달아 맞히면 한 발마다 피해가 10%씩 늘어 최대 50%까지 오르고, 대상을 바꾸면 처음부터 다시 쌓습니다(꿰뚫는 집중). 울림 말뚝 곁의 적을 노릴 때는 80 더 멀리 닿습니다. 쓰러져도 잠시 뒤 기지에서 다시 나옵니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 0, ether: 0 },
      buildTime: 0,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1860, armor: 2, moveSpeed: 70, attackDamage: 96, attackCooldown: 1.6, attackRange: 260, sightRange: 340, stakeReach: 80 },
      projectile: { style: 'tracer', speed: 1200, color: BONE, trailLength: 18, focusRamp: { step: 0.1, max: 0.5 } },
      visual: { hull: 'triangle', size: 9, locomotion: 'foot' },
      role: 'back',
    },
    respawnSec: 40,
    castRange: 420,
    rankKills: [5, 11, 20, 33, 50],
    perRank: [{ stat: 'maxHp', op: 'mul', value: 0.05 }, { stat: 'attackDamage', op: 'mul', value: 0.08 }],
    evolve: [
      { atTier: 2, name: '고른 숨', description: '숨을 고르는 틈이 짧아집니다(공격 속도 +14%).',
        modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.12 }] },
      { atTier: 3, name: '땅의 귀', description: '말뚝 곁의 적에게 40 더 멀리 닿고(모두 120), 공격력이 10% 늘어납니다.',
        modifiers: [{ stat: 'stakeReach', op: 'add', value: 40 }, { stat: 'attackDamage', op: 'mul', value: 0.1 }] },
    ],
    lines: {
      boss: {
        default: '무겁게 걷는군. 땅이 다 일러바친다.',
        en_bossTrain: '쇠바퀴 소리. 바퀴 사이가 빈다.',
        en_juggernaut: '발이 무거운 놈. 숨을 곳이 없다.',
        en_hiveMother: '어미의 숨이 들린다. 거기다.',
        en_archon: '떠 있어도 그림자는 땅에 떨어진다.',
        en_abyss: '물 밑에서도 떨림은 온다.',
        en_cradle: '오래 잠든 것. 심장이 느리다.',
        en_agwi: '배고픈 소리. 굴에서 듣던 그 소리다.',
      },
      tier: ['숨이 고르다.', '땅이 더 잘 들린다.', '천 길 아래까지 들린다.'],
    },
  },
  ultimate: {
    name: '천 길 아래의 화살',
    description: '테레스가 3초 동안 땅에 귀를 대고 겨눕니다(그동안 움직이지 않고, 붉은 겨눔선이 보입니다). 그 뒤 고른 쪽으로 지도 끝까지 꿰뚫는 한 발(폭 70)을 쏩니다. 선 위의 모든 적에게 피해 1200을 줍니다(보스는 60%). 겨누는 사이 테레스가 쓰러지면 쏘지 못합니다. 테레스가 살아 있어야 쓸 수 있습니다.',
    targeting: { type: 'line', length: 3000, width: 70 },
    effects: [],
    special: { kind: 'abyssShot', aim: 3, width: 70, damage: 1200, bossMul: 0.6 },
    fx: { shake: 0.5, flash: true, particles: 'energy', color: ECHO },
  },
  mechanic: {
    type: 'echoStake',
    name: '울림 말뚝',
    description: '충전(20초)이 차면 아군 곁(600 안)에 뼈 말뚝을 박습니다(최대 3개, 넘으면 가장 오래된 말뚝이 무너짐). 말뚝 주변(200)의 적은 받는 피해가 20% 늘고 숨지 못합니다: 잠복·은신이 풀리고, 땅속에 잠긴 보스도 솟아오릅니다. 테레스는 말뚝 곁의 적을 노릴 때 사거리가 80 더 닿습니다. 말뚝(체력 500)은 적에게 부서질 수 있습니다.',
    stakeId: 'tr_stake',
    recharge: 20,
    maxDistance: 600,
    maxStakes: 3,
    radius: 200,
    vuln: 0.2,
  },
  passive: {
    id: 'tr_hunt',
    name: '굴 사냥법',
    description: '테레스의 공격력이 10%, 테레스 병력의 사거리가 8% 늘어납니다.',
    modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'attackRange', op: 'mul', value: 0.08, filter: MINE }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 울림 말뚝과 꿰뚫는 집중을 쓰는 방식이 바뀐다 (규칙은 engine/teresDoc.ts, id 로 갈라 넣는다)
    { id: 'tr_docBurrow', name: '말뚝 울타리 교리', unlockLevel: 6,
      description: '굴 사냥법 대신: 말뚝을 4개까지 박습니다. 말뚝 주변의 적은 받는 피해가 늘지 않는 대신 35% 느려집니다(보스는 절반). 말뚝 주변의 내 병력은 받는 피해가 15% 줄어듭니다. 지킬 길목에 말뚝을 박으세요.',
      modifiers: [] },
    { id: 'tr_docSilence', name: '사냥감 몰이 교리', unlockLevel: 10,
      description: '굴 사냥법 대신: 테레스가 같은 적을 두 번 잇달아 맞히면 그 적이 사냥감이 됩니다. 곁의 내 병력이 모두 사냥감에게 달려들고, 사냥감은 받는 피해가 15% 늘어납니다. 사냥감이 쓰러지면 테레스의 꿰뚫는 집중이 처음으로 돌아가지 않고 다음 적에게 이어집니다.',
      modifiers: [] },
    { id: 'tr_docPack', name: '짐승 굴 교리', unlockLevel: 15,
      description: '굴 사냥법 대신: 말뚝마다 울림 사냥짐승 한 마리가 굴에서 나와 말뚝 곁(200)을 스스로 지킵니다(명령은 받지 않고, 병력 상한에 들지 않음). 쓰러지면 14초 뒤 다시 나오고, 말뚝이 무너지면 함께 돌아갑니다. 그 대신 말뚝 주변의 적이 받는 피해가 늘지 않습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'tr_slinger',
      name: '굴 투석병',
      description: '굴에서 자란 젊은 사냥꾼. 가죽 끈으로 뾰족한 돌을 멀리 던집니다.',
      side: 'player',
      tags: ['bio', 'light'],
      cost: { alloy: 65, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 250, armor: 0, moveSpeed: 64, attackDamage: 23, attackCooldown: 1, attackRange: 220, sightRange: 290 },
      projectile: { style: 'tracer', speed: 620, color: '#b8ab8c', trailLength: 10 },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'tr_shield',
      name: '굴 방패꾼',
      description: '굴 짐승의 등딱지로 만든 큰 방패를 든 전사. 앞에서 맞아 주며, 앞쪽에서 날아온 직격을 30% 막습니다.',
      side: 'player',
      tags: ['bio', 'armored'],
      cost: { alloy: 120, ether: 10 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 780, armor: 4, moveSpeed: 56, attackDamage: 19, attackCooldown: 1.1, attackRange: 50, sightRange: 260, frontGuard: 0.3 },
      projectile: { style: 'tracer', speed: 0, color: BONE, cleave: { radius: 36, arc: 35 } },
      visual: { hull: 'square', size: 11, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'tr_beast',
      name: '울림 사냥짐승',
      description: '테레스가 길들인 눈 없는 굴 짐승. 떨림을 따라 빠르게 달려들어 물고, 물린 적은 1.5초 동안 25% 느려집니다.',
      side: 'player',
      tags: ['bio', 'light'],
      cost: { alloy: 90, ether: 15 },
      buildTime: 6,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 455, armor: 1, moveSpeed: 105, attackDamage: 30, attackCooldown: 0.7, attackRange: 40, sightRange: 300 },
      projectile: { style: 'tracer', speed: 0, color: ECHO, slow: { factor: 0.75, duration: 1.5 } },
      visual: { hull: 'chevron', size: 10, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'tr_harpoon',
      name: '작살 꿰기',
      description: '테레스가 누른 쪽으로 밧줄 달린 작살을 던집니다(길이 420). 처음 맞은 적에게 피해 220을 주고 테레스 앞까지 끌어당긴 뒤 0.6초 동안 묶습니다. 보스·시설은 끌려오지 않고 피해만 받습니다.',
      cooldown: 14,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'line', width: 40, length: 420 },
      fromHero: true,
      effects: [{ kind: 'harpoon', length: 420, width: 40, damage: 220, stun: 0.6 }],
      fx: { shake: 0.15, particles: 'sparks', color: BONE },
      glyph: '⥉',
    },
    {
      id: 'tr_tremor',
      name: '땅울림 경보',
      description: '고른 곳(반경 220)의 땅을 울립니다. 6초 동안 안의 적이 드러나(잠복·은신이 풀림) 35% 느려집니다(보스는 절반만).',
      cooldown: 30,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 220 },
      effects: [{ kind: 'tremor', radius: 220, duration: 6, slow: 0.35 }],
      fx: { shake: 0.2, particles: 'smoke', color: ECHO },
      glyph: '≋',
    },
    {
      id: 'tr_scatter',
      name: '뼈 산탄',
      description: '테레스가 누른 쪽으로 뼈 조각을 부채꼴로 흩뿌립니다(길이 260, 좌우 35도). 안의 적 모두에게 피해 160을 주고 조금 밀어냅니다.',
      cooldown: 22,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'line', width: 160, length: 260, arc: 35 },
      fromHero: true,
      effects: [{ kind: 'cone', range: 260, arc: 35, damage: 160, push: 30 }],
      fx: { shake: 0.2, particles: 'sparks', color: BONE },
      glyph: '⋔',
    },
  ],
  deputy: {
    passive: {
      id: 'tr_deputyEar',
      name: '땅에 귀 대기',
      description: '모든 아군의 사거리가 5% 늘고 받는 피해가 2% 줄어듭니다.',
      modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.05 }, { stat: 'damageTaken', op: 'mul', value: -0.02 }],
    },
    skill: {
      id: 'tr_deputyTremor',
      name: '먼 땅울림',
      description: '테레스가 멀리서 땅을 울려 지정 구역(반경 160)의 적을 4초 동안 드러내고 30% 느리게 합니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'tremor', radius: 160, duration: 4, slow: 0.3 }],
      fx: { shake: 0.15, particles: 'smoke', color: ECHO },
      glyph: '≋',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_trBone',
      name: '작살촉 갈기',
      description: '테레스 공격력이 단계마다 10%, 최대 체력이 8% 늘어납니다. (테레스 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 25 }, { alloy: 250, ether: 40 }],
      researchTime: 14,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: ME }, { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }],
      glyph: '⥉',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'tr_slinger' }, { type: 'unlockUnit', unitId: 'tr_shield' }, { type: 'unlockSkill', skillId: 'tr_harpoon' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'tr_beast' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
    ] },
    { level: 3, perks: [
      { type: 'unlockSkill', skillId: 'tr_tremor' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ME }, label: '테레스 최대 체력 +8%' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'tr_scatter' },
      { type: 'skillTweak', skillId: 'tr_harpoon', effectScale: 1.2, label: '작살 꿰기 피해 +20%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ME }, label: '테레스 공격력 +8%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, label: '테레스 병력 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['tr_slinger'] } }, label: '굴 투석병 사거리 +10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: ME }, label: '테레스 장갑 +1' },
    ] },
    { level: 7, perks: [
      { type: 'skillTweak', skillId: 'tr_harpoon', cooldownMul: 0.8, label: '작살 꿰기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.08, filter: MINE }, label: '테레스 병력 비용 -8%' },
    ] },
    { level: 8, perks: [
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.1, filter: { unitIds: ['tr_beast'] } }, label: '울림 사냥짐승 이동 속도 +10%' },
      { type: 'skillTweak', skillId: 'tr_scatter', effectScale: 1.25, label: '뼈 산탄 피해 +25%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: ME }, label: '테레스 공격 속도 +9%' },
      { type: 'skillTweak', skillId: 'tr_tremor', cooldownMul: 0.8, label: '땅울림 경보 재사용 -20%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.12, filter: ME }, label: '[극의] 테레스 공격력 +12%' },
      { type: 'skillTweak', skillId: 'tr_harpoon', cooldownMul: 0.75, label: '[극의] 작살 꿰기 재사용 -25%' },
    ] },
  ],
};

export default commander;
