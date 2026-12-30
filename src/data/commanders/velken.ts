import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 벨켄 — 심층 기원 여섯 번째 사령관 (5.103). 칭호 「화구지기」. 영웅형이 아닌 일반형.
 * 정체성: 땅속 불길에 숨구멍을 터 주며 살아온 늙은 화구지기. 막아 둔 불은 언젠가 한꺼번에 터진다는 것을 안다.
 *   느리고 짧은 말투. 기다림을 가르친다. "아직이다. 아직. … 지금."
 *  - 고유 장치 「화구 트기」: 땅에 화구를 트면 압력이 저절로 찬다. 튼 화구를 누르면 터진다. 오래 참을수록 세다. (규칙은 engine/vents.ts)
 *  - 궁극기 「깨어난 산」: 누른 곳에 화산이 솟아 12초 동안 용암덩이를 쏟는다.
 * 병력은 화구 곁에서 살아온 이들: 화구 파수꾼 · 증기 작살꾼 · 현무암 거수.
 */
const IDS = ['vn_warden', 'vn_harpooner', 'vn_colossus'];
const MINE: UnitFilter = { unitIds: IDS };
const LAVA = '#ff8a3c';
const STEAM = '#ffe0c0';

const commander: CommanderDef = {
  id: 'velken',
  name: '벨켄',
  title: '화구지기',
  origin: '심층',
  description: '“아직이다. 아직. … 지금.” 땅속 불길에 숨구멍을 터 주며 살아온 늙은 화구지기. 싸움터에 화구를 열고, 압력이 차오르기를 기다렸다가 터뜨립니다. 일찍 터뜨리면 약하고, 오래 참으면 셉니다. 하나가 터지면 땅속으로 이어진 다른 화구도 끓어오릅니다. 언제까지 참을지가 곧 실력입니다.',
  themeColor: LAVA,
  order: 53,
  startingSquad: [{ unitId: 'vn_warden', count: 3 }, { unitId: 'vn_harpooner', count: 2 }],
  ultimate: {
    name: '깨어난 산',
    description: '누른 곳에서 화산이 솟아 산자락(180)의 적에게 275 피해를 주고 한가운데의 적을 밀어내며, 12초 동안 주변(400)의 적에게 0.5초마다 용암덩이를 던집니다. 용암덩이는 떨어진 곳 주변(90)에 110 피해를 줍니다(보스 절반). 열어 둔 화구도 모두 압력이 가득 차 차례로 터집니다.',
    targeting: { type: 'point', previewRadius: 400 },
    effects: [],
    special: { kind: 'wokenPeak', duration: 12, interval: 0.5, reach: 400, radius: 90, damage: 110, bossMul: 0.5 },
    fx: { shake: 0.3, flash: true, particles: 'sparks', color: LAVA },
  },
  mechanic: {
    type: 'vents',
    name: '화구 트기',
    description: '화구는 11초마다 1개씩 충전되며, 최대 2개까지 쌓입니다. 버튼을 누른 뒤 내 병력 곁(420 안)을 누르면 화구를 엽니다(동시에 3개까지, 넘으면 가장 오래된 화구가 닫힘). 화구의 압력은 12초에 걸쳐 자동으로 찹니다. 버튼을 누른 뒤 열어 둔 화구를 누르면 터뜨립니다. 압력이 가득하면 주변(170)의 적에게 400 피해를 주고 1.4초 어지럽게 하며(보스는 피해만), 덜 찼으면 좁고 약합니다(압력이 4분의 1 이상 차야 터뜨릴 수 있습니다). 터진 자리에는 4초 동안 용암이 남고, 화구는 다시 처음부터 찹니다.',
    recharge: 11, maxCharges: 2, maxVents: 3, maxDistance: 420, fillTime: 12, radius: 170, damage: 400,
  },
  passive: {
    id: 'vn_linkedDeep',
    name: '이어진 땅속',
    description: '화구들은 땅속으로 이어져 있습니다. 화구 하나를 터뜨리면 다른 화구의 압력이 25% 오릅니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 화구의 규칙이 바뀐다 (규칙은 engine/vents.ts, id 로 갈라 넣는다)
    { id: 'vn_docChain', name: '줄화산 교리', unlockLevel: 6,
      description: '이어진 땅속 대신: 화구 하나를 터뜨리면 압력이 40% 넘게 찬 다른 화구도 0.35초 간격으로 따라 터집니다. 그 대신 터질 때의 피해가 15% 줄어듭니다.',
      modifiers: [] },
    { id: 'vn_docLeak', name: '새는 틈 교리', unlockLevel: 10,
      description: '이어진 땅속 대신: 압력이 반쯤 찬 화구는 곁에 적이 있으면 자동으로 터집니다. 작게 자주 터지고, 손이 덜 갑니다. 그 대신 가득 찰 때까지 참기 어렵습니다.',
      modifiers: [] },
    { id: 'vn_docDeep', name: '깊은 화구 교리', unlockLevel: 15,
      description: '이어진 땅속 대신: 화구를 1개만 열 수 있습니다. 그 대신 압력이 두 배까지 차고, 터지는 범위가 20% 넓어집니다. 압력이 두 배로 찬 화구는 보통 화구의 두 배 반에 가까운 피해를 줍니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'vn_warden',
      name: '화구 파수꾼',
      description: '식은 용암으로 구운 두꺼운 돌방패를 든 파수꾼. 화구 앞에 버티고 서서 적을 붙잡아 둡니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 85, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 380, armor: 3, moveSpeed: 60, attackDamage: 17, attackCooldown: 0.95, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: LAVA, cleave: { radius: 40, arc: 60 } },
      visual: { hull: 'circle', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'vn_harpooner',
      name: '증기 작살꾼',
      description: '등에 진 압력솥의 김으로 작살을 쏘는 사수. 멀리서(240) 쏘고, 장갑을 잘 뚫습니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 100, ether: 10 },
      buildTime: 5.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 190, armor: 0, moveSpeed: 60, attackDamage: 30, attackCooldown: 1.3, attackRange: 240, sightRange: 300 },
      projectile: { style: 'tracer', armorPierce: 3, speed: 760, color: STEAM, trailLength: 18 },
      visual: { hull: 'triangle', size: 8, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'vn_colossus',
      name: '현무암 거수',
      description: '화구에서 기어 나온 커다란 바위 짐승. 등의 굴뚝으로 김을 내뿜고 두 앞발로 땅을 내리칩니다. 화구 곁(210)에서는 몸이 달아올라 공격 속도가 30% 오릅니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['bio', 'heavy', 'armored'],
      cost: { alloy: 220, ether: 40 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1345, armor: 5, moveSpeed: 48, attackDamage: 56, attackCooldown: 1.5, attackRange: 55, sightRange: 280 },
      projectile: { style: 'shell', speed: 0, color: LAVA, splashRadius: 60 },
      ventHaste: 0.3,
      visual: { hull: 'diamond', size: 14, locomotion: 'foot' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'vn_bombs',
      name: '화산탄',
      description: '지정한 곳(반경 130)에 달군 바위 여섯 개가 쏟아집니다. 바위마다 떨어진 자리 주변(60)에 55 피해를 줍니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 130 },
      effects: [{ kind: 'bombardment', shells: 6, interval: 0.18, spread: 90, shellRadius: 60, damagePerShell: 55 }],
      fx: { shake: 0.08, particles: 'sparks', color: LAVA },
      glyph: '⁂',
    },
    {
      id: 'vn_stoke',
      name: '압력 돋우기',
      description: '튼 화구 모두의 압력이 단번에 40% 오릅니다. 열어 둔 화구가 없으면 쓸 수 없습니다.',
      cooldown: 26,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'ventStoke', amount: 0.4 }],
      fx: { shake: 0.05, particles: 'sparks', color: LAVA },
      glyph: '⇑',
    },
    {
      id: 'vn_steam',
      name: '더운 김',
      description: '열어 둔 화구마다 더운 김이 피어올라 주변(200)의 아군이 최대 체력의 14%를 회복하고, 5초 동안 받는 피해가 15% 줄어듭니다. 열어 둔 화구가 없으면 쓸 수 없습니다.',
      cooldown: 26,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'warmSteam', radius: 200, heal: 0.14, guard: 0.15, duration: 5 }],
      fx: { shake: 0.02, particles: 'smoke', color: STEAM },
      glyph: '♨',
    },
  ],
  deputy: {
    passive: {
      id: 'vn_deputyHide',
      name: '달궈진 가죽',
      description: '벨켄이 불 곁에서 견디는 법을 일러 줍니다. 모든 병력의 최대 체력이 4% 늘어나고 받는 피해가 2% 줄어듭니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.04 }, { stat: 'damageTaken', op: 'mul', value: -0.02 }],
    },
    skill: {
      id: 'vn_deputyBombs',
      name: '화산탄',
      description: '지정한 곳(반경 120)에 달군 바위 다섯 개가 쏟아집니다. 바위마다 떨어진 자리 주변(60)에 50 피해를 줍니다.',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'bombardment', shells: 5, interval: 0.18, spread: 80, shellRadius: 60, damagePerShell: 50 }],
      fx: { shake: 0.08, particles: 'sparks', color: LAVA },
      glyph: '⁂',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_vnBasalt',
      name: '식은 용암 갑옷',
      description: '벨켄의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (벨켄 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '⛰',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'vn_warden' }, { type: 'unlockUnit', unitId: 'vn_harpooner' }, { type: 'unlockSkill', skillId: 'vn_bombs' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['vn_warden'] } }, label: '화구 파수꾼 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'vn_colossus' }, { type: 'unlockSkill', skillId: 'vn_stoke' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'vn_steam' },
      { type: 'skillTweak', skillId: 'vn_bombs', cooldownMul: 0.85, label: '화산탄 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['vn_harpooner'] } }, label: '증기 작살꾼 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['vn_colossus'] } }, label: '현무암 거수 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'vn_stoke', cooldownMul: 0.8, label: '압력 돋우기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['vn_colossus'] } }, label: '현무암 거수 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '벨켄의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'vn_steam', cooldownMul: 0.8, label: '더운 김 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['vn_harpooner'] } }, label: '증기 작살꾼 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '벨켄의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 벨켄의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'vn_bombs', cooldownMul: 0.75, label: '[극의] 화산탄 재사용 -25%' },
    ] },
  ],
};

export default commander;
