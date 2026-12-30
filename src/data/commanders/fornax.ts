import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 포르낙스 — 항성 기원 다섯째 사령관 (5.33). 칭호 「별의 대장장이」. 영웅형이 아닌 일반형.
 * 정체성: 태양족 함대의 무기를 벼리던 늙은 대장장이. 별이 식어 가는 것을 오래 지켜보다가
 *   "쇠는 두드릴수록 별에 가까워진다"고 믿게 되었다. 쓰러진 적에게서 별빛 조각을 거두어 제 병사를 다시 벼린다.
 *   말수가 적고 무뚝뚝하지만, 제가 벼린 병사가 쓰러지면 오래 말이 없다.
 *  - 고유 장치 「별의 용광로」: 내 병력 곁(500)에서 쓰러진 적이 별 조각을 떨군다(보통 1 · 정예 3 · 보스 10).
 *    버튼을 누르고 내 병력 하나를 누르면 2초 동안 그 자리에서 벼려져(맞지 않음) 단계가 하나 오른다. n 단계 값은 10 × n 조각. 단계 상한 없음.
 *    단계마다 최대 체력 +40% · 공격력 +25%. 겉모습: 1~3단계 어깨 금빛 띠 · 4~6단계 쇳물 빛과 불티 · 7단계부터 달궈진 몸·무기 불꽃·몸집 +10%. 3단계 항성 갑주(받는 피해 -15%) · 6단계 플레어(공격마다 불꽃) · 9단계 태양핵(한 번 다시 일어섬).
 *    버튼을 길게 누르면 알아서 고른다 (단계가 가장 높은 병력, 없으면 가장 비싼 병력).
 *  - 궁극기 「초신성 단조」: 20초 동안 내 병력 모두 +3단계. 끝날 때 가장 높은 단계의 병력이 터진다(반지름 300, 단계 × 60).
 * 병력은 그가 벼린 별쇠 병사: 견습 단조병 · 불씨 사수 · 모루 수호자.
 */
const IDS = ['fx_apprentice', 'fx_ember', 'fx_anvil'];
const MINE: UnitFilter = { unitIds: IDS };
const GOLD = '#ffc85a';
const MOLTEN = '#ff7a2a';
const WHITE = '#fff2d0';

const commander: CommanderDef = {
  id: 'fornax',
  name: '포르낙스',
  title: '별의 대장장이',
  origin: '항성',
  description: '“쇠는 두드릴수록 별에 가까워지오.” 태양족 함대의 무기를 벼리던 늙은 대장장이. 별이 식어 가는 것을 오래 지켜본 끝에, 쓰러진 적이 남긴 별빛 조각으로 제 병사를 다시 벼립니다. 병사 하나를 골라 벼릴수록 그 병사는 더 크고, 더 단단하고, 더 밝아집니다. 누구를 키울지 고르는 사령관입니다.',
  themeColor: GOLD,
  order: 44,
  startingSquad: [{ unitId: 'fx_apprentice', count: 4 }, { unitId: 'fx_ember', count: 1 }],
  ultimate: {
    name: '초신성 단조',
    description: '용광로의 불을 한계까지 올립니다. 20초 동안 내 병력 모두가 벼림 단계 +3을 얻습니다(강화만, 태양핵 부활은 빼고). 끝나는 순간, 단계가 가장 높은 병력이 초신성처럼 터져 주변(300)의 적에게 단계 × 60 피해를 줍니다(장갑 무시, 보스 절반). 터진 병력은 살아남습니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'supernova', duration: 20, tiers: 3, radius: 300, perTier: 60, bossMul: 0.5 },
    fx: { shake: 0.3, flash: true, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'forge',
    name: '별의 용광로',
    description: '내 병력 곁(500 안)에서 적이 쓰러지면 별 조각을 떨굽니다(보통 1, 정예 3, 보스 10). 버튼을 누른 뒤 내 병력 하나를 누르면, 그 병력이 그 자리에서 2초 동안 벼려집니다(그동안 맞지 않고 움직이지 않음). 다 벼려지면 벼림 단계가 1 오릅니다. n단계로 올리는 데 별 조각이 10 × n개 듭니다(1단계 10, 2단계 20, …). 단계에는 끝이 없습니다. 단계마다 최대 체력이 40%, 공격력이 25% 늘어납니다. 겉모습도 바뀝니다: 1~3단계 어깨에 금빛 띠, 4~6단계 몸 틈의 쇳물 빛과 머리 위 불티, 7단계부터 몸이 붉게 달궈지고 무기에 불꽃이 붙으며 몸집이 10% 커집니다. 3단계 「항성 갑주」의 받는 피해가 15% 줄어듭니다. 6단계 「플레어」 공격마다 맞은 곳 주변(60)의 적에게 그 피해의 20% 불꽃. 9단계 「태양핵」 쓰러지면 한 번 체력 절반으로 다시 일어섭니다. 버튼을 길게 누르면 알아서 고릅니다(단계가 가장 높은 병력, 없으면 가장 비싼 병력).',
    shardRange: 500,
    shards: { normal: 1, elite: 3, boss: 10 },
    costPer: 10,
    forgeTime: 2,
    perTier: { hp: 0.4, damage: 0.25 },
    armorTier: 3,
    armor: 0.15,
    flareTier: 6,
    flareRadius: 60,
    flareMul: 0.2,
    coreTier: 9,
    coreRevive: 0.5,
  },
  passive: {
    id: 'fx_legacy',
    name: '유산',
    description: '벼린 쇠는 사라지지 않습니다. 벼린 병력이 쓰러지면 그 병력에 들인 별 조각의 절반을 돌려받습니다.',
    modifiers: [{ stat: 'forgeLegacy', op: 'add', value: 0.5 }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 별의 용광로로 무엇을 벼리는지가 바뀐다 (규칙은 engine/fornaxDoc.ts, id 로 갈라 넣는다)
    { id: 'fx_docSpark', name: '대물림 교리', unlockLevel: 6,
      description: '유산 대신: 벼린 병력이 쓰러지면, 곁(350)의 내 병력 가운데 가장 값진 병력이 그 벼림 단계보다 1 낮은 단계를 이어받습니다(이어받는 쪽 단계가 더 낮을 때만). 그 대신 쓰러진 병력에 들인 별 조각은 돌려받지 않습니다. 쇠는 다음 병사에게 넘어갑니다.',
      modifiers: [] },
    { id: 'fx_docAnvil', name: '마지막 불꽃 교리', unlockLevel: 10,
      description: '유산 대신: 벼리기가 2초 걸리지 않고 곧바로 끝납니다(싸우던 병력이 멈추지 않는 대신 그동안 맞지 않는 보호도 없습니다). 벼린 병력이 쓰러지면 터져, 주변(150)의 적에게 벼림 단계 × 60 피해(보스 절반)를 줍니다. 그 대신 들인 별 조각은 돌려받지 않습니다.',
      modifiers: [] },
    { id: 'fx_docFurnace', name: '두루 벼리기 교리', unlockLevel: 15,
      description: '유산 대신: 병력 하나가 아니라 군 전체를 벼립니다. 벼릴 때마다 군 단계가 하나 올라, 내 병력 모두(나중에 나올 병력도)가 단계마다 최대 체력 +6%·공격력 +4%를 얻습니다. 값은 보통의 3배(1단계 30, 2단계 60, …). 그 대신 병력 하나를 키울 수 없어 3·6·9단계 특전이 없고, 불씨 나누기는 군 단계의 절반을 나눠 줍니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'fx_apprentice',
      name: '견습 단조병',
      description: '포르낙스가 처음 벼린 별쇠 병사. 가슴 속 작은 불씨로 떠다니며, 망치로 앞의 적을 내리칩니다. 싸고 빨리 나옵니다. 벼려 키우기 좋은 첫 쇠입니다.',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 65, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 480, armor: 1, moveSpeed: 66, attackDamage: 22, attackCooldown: 0.85, attackRange: 40, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 32, arc: 35 } },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'fx_ember',
      name: '불씨 사수',
      description: '용광로의 불씨를 쇠 활에 걸어 쏘는 병사. 뒤에서 멀리(230) 쏘고, 맞은 적은 잠깐 불탑니다(화상 1겹).',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 80, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 275, armor: 0, moveSpeed: 62, attackDamage: 25, attackCooldown: 0.9, attackRange: 230, sightRange: 290, burn: 1 },
      projectile: { style: 'tracer', speed: 620, color: MOLTEN, trailLength: 14 },
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'fx_anvil',
      name: '모루 수호자',
      description: '모루를 방패 삼아 든 큰 별쇠 병사. 받는 피해가 15% 적고, 곁(120)의 아군이 받는 피해의 20%를 대신 받습니다. 벼리면 앞줄 전체가 단단해집니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 170, ether: 30 },
      buildTime: 9,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 1450, armor: 4, moveSpeed: 46, attackDamage: 35, attackCooldown: 1.2, attackRange: 48, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: WHITE, cleave: { radius: 55, arc: 60 } },
      anvilGuard: { radius: 120, share: 0.2, reduce: 0.15 },
      visual: { hull: 'hexagon', size: 13, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'fx_quench',
      name: '담금질',
      description: '달군 쇠를 식혀 단단하게 합니다. 지정한 곳(반경 200)에 8초 동안 김이 서려, 안에 있는 내 병력의 받는 피해가 25% 줄어듭니다. 끝날 때 남은 열이 터져 안의 적에게 80 피해를 줍니다.',
      cooldown: 30,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'quench', radius: 200, duration: 8, reduce: 0.25, damage: 80 }],
      fx: { shake: 0.04, particles: 'energy', color: WHITE },
      glyph: '≈',
    },
    {
      id: 'fx_hammer',
      name: '별똥 망치',
      description: '하늘에서 달군 쇳덩이를 떨어뜨립니다. 지정한 곳(반경 150)에 잠시 뒤 떨어져 180 피해를 줍니다. 이것에 쓰러진 적은 별 조각을 곱절로 떨굽니다.',
      cooldown: 25,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'starHammer', radius: 150, damage: 180, delay: 0.7 }],
      fx: { shake: 0.08, particles: 'energy', color: MOLTEN },
      glyph: '✦',
    },
    {
      id: 'fx_share',
      name: '불씨 나누기',
      description: '벼린 병사의 불씨를 곁의 동료에게 나눠 줍니다. 2단계 이상 벼린 내 병력을 누르면, 그 곁(250)의 내 병력 모두가 10초 동안 그 병력 단계의 절반(내림)만큼 벼림 단계를 더 얻습니다. 벼린 병력이 없으면 쓸 수 없습니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 250 },
      effects: [{ kind: 'forgeShare', pick: 90, radius: 250, duration: 10 }],
      fx: { shake: 0.03, flash: true, particles: 'energy', color: GOLD },
      glyph: '☉',
    },
  ],
  deputy: {
    passive: {
      id: 'fx_deputyTemper',
      name: '단단한 쇠',
      description: '포르낙스가 곁에서 쇠를 봐 줍니다. 모든 병력의 장갑이 1, 공격력이 3% 늘어납니다.',
      modifiers: [{ stat: 'armor', op: 'add', value: 1 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'fx_deputyHammer',
      name: '별똥 망치',
      description: '달군 쇳덩이를 떨어뜨립니다. 지정한 곳(반경 110)에 잠시 뒤 떨어져 130 피해를 줍니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'starHammer', radius: 110, damage: 130, delay: 0.7 }],
      fx: { shake: 0.06, particles: 'energy', color: MOLTEN },
      glyph: '✦',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_fxBellows',
      name: '풀무질',
      description: '포르낙스의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (포르낙스 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '♨',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'fx_apprentice' }, { type: 'unlockUnit', unitId: 'fx_ember' }, { type: 'unlockSkill', skillId: 'fx_quench' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['fx_apprentice'] } }, label: '견습 단조병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'fx_anvil' }, { type: 'unlockSkill', skillId: 'fx_hammer' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'fx_share' },
      { type: 'skillTweak', skillId: 'fx_quench', cooldownMul: 0.85, label: '담금질 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['fx_ember'] } }, label: '불씨 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['fx_anvil'] } }, label: '모루 수호자 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'fx_hammer', cooldownMul: 0.8, label: '별똥 망치 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['fx_anvil'] } }, label: '모루 수호자 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '포르낙스의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'fx_share', cooldownMul: 0.8, label: '불씨 나누기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['fx_apprentice'] } }, label: '견습 단조병 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '포르낙스의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 포르낙스의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'fx_quench', cooldownMul: 0.75, label: '[극의] 담금질 재사용 -25%' },
    ] },
  ],
};

export default commander;
