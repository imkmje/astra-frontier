import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 하겐 — 강철 기원 (5.107). 칭호 「이름을 외우는 교관」. 영웅형이 아닌 일반형.
 * 정체성: 신병 훈련소의 늙은 교관. 내보낸 병사 사백여 명의 이름을 모두 외운다. 짧고 무뚝뚝한 군인 말투.
 *   "번호 말고 이름을 대라. 그래야 내가 외운다."
 *  - 고유 장치 「훈장 수여」: 훈장을 모아 병사를 눌러 진급시킨다. 이름과 계급장이 붙는다. (규칙은 engine/medal.ts)
 *  - 패시브 「끝까지 부르는 이름」: 진급한 병사가 쓰러지면 전우들이 분발한다.
 *  - 궁극기 「전원 차렷」: 모두 한 계급 오르고, 한 번은 쓰러지지 않는다.
 * 병력은 훈련소 사람들: 신병 소총수 · 방패 조교 · 교관 장갑차.
 */
const IDS = ['hg_recruit', 'hg_drill', 'hg_carrier'];
const MINE: UnitFilter = { unitIds: IDS };
const BRASS = '#ffcf6b';

const commander: CommanderDef = {
  id: 'hagen',
  name: '하겐',
  title: '이름을 외우는 교관',
  origin: '강철',
  description: '“번호 말고 이름을 대라. 그래야 내가 외운다.” 신병 훈련소의 늙은 교관. 훈장을 모아 두었다가 병사를 골라 진급시킵니다. 진급한 병사는 체력을 회복하고 계급마다 강해지며, 상사가 되면 주변의 전우까지 빨라집니다.',
  themeColor: '#d9a94a',
  order: 57,
  startingSquad: [{ unitId: 'hg_recruit', count: 3 }, { unitId: 'hg_drill', count: 2 }],
  ultimate: {
    name: '전원 차렷',
    description: '전장의 아군 모두가 최대 체력의 30%를 회복하고, 내 병사는 한 계급씩 오릅니다. 14초 동안 공격력이 25%, 공격 속도가 20% 오르고 받는 피해가 20% 줄어듭니다. 그동안 쓰러질 만큼 피해를 받아도 병사마다 한 번은 체력 30%로 버팁니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'rollCall', duration: 14, heal: 0.3, attack: 0.25, haste: 0.2, guard: 0.2 },
    fx: { shake: 0.12, flash: false, particles: 'sparks', color: BRASS },
  },
  mechanic: {
    type: 'medals',
    name: '훈장 수여',
    description: '훈장은 10초마다 1개씩 충전되며, 최대 3개까지 쌓입니다. 버튼을 누른 뒤 내 병사를 누르면(70 안에서 가장 가까운 병사) 한 계급 진급합니다. 상병, 하사, 상사까지 세 번 진급할 수 있습니다. 진급하는 순간 최대 체력의 40%를 회복하고, 계급마다 공격력 18%, 최대 체력 15%가 늘고 받는 피해가 6% 줄어듭니다. 상사 주변(140)의 전우는 공격 속도가 12% 빨라집니다.',
    recharge: 10, maxCharges: 3, radius: 70, maxRank: 3, attack: 0.18, hp: 0.15, guard: 0.06, heal: 0.4, aura: 140, haste: 0.12,
  },
  passive: {
    id: 'hg_names',
    name: '끝까지 부르는 이름',
    description: '진급한 병사가 쓰러지면 주변(220)의 아군 공격력이 6초 동안 20% 오르고, 쓰러진 병사의 계급 하나마다 훈장이 35%씩 충전됩니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 진급하는 규칙이 바뀐다 (규칙은 engine/medal.ts, id 로 갈라 넣는다)
    { id: 'hg_docPair', name: '전우조 교리', unlockLevel: 6,
      description: '끝까지 부르는 이름 대신: 훈장을 주면 그 병사와 가장 가까운(170 안) 전우도 함께 한 계급 오릅니다. 함께 오르는 전우는 하사까지만 오릅니다.',
      modifiers: [] },
    { id: 'hg_docField', name: '야전 진급 교리', unlockLevel: 10,
      description: '끝까지 부르는 이름 대신: 적 6기를 쓰러뜨린 병사는 훈장 없이도 한 계급 진급합니다. 이 방법으로는 하사까지만 진급합니다.',
      modifiers: [] },
    { id: 'hg_docRoll', name: '마지막 점호 교리', unlockLevel: 15,
      description: '끝까지 부르는 이름 대신: 진급한 병사는 쓰러질 만한 피해를 입어도 한 번은 체력 30%로 버티고, 1.5초 동안 피해를 받지 않습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'hg_recruit',
      name: '신병 소총수',
      description: '훈련소를 갓 나온 소총수. 값이 싸고 금방 나옵니다. 멀리서(190) 쏩니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 75, ether: 0 },
      buildTime: 3.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 190, armor: 0, moveSpeed: 62, attackDamage: 13, attackCooldown: 0.7, attackRange: 190, sightRange: 280 },
      projectile: { style: 'tracer', speed: 900, color: BRASS },
      visual: { hull: 'circle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'hg_drill',
      name: '방패 조교',
      description: '신병 앞에 서는 조교. 넓은 방패로 막고 진압봉으로 앞의 적을 함께 후려칩니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 110, ether: 5 },
      buildTime: 5.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 420, armor: 5, moveSpeed: 56, attackDamage: 20, attackCooldown: 1.1, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: BRASS, cleave: { radius: 46, arc: 80 } },
      visual: { hull: 'square', size: 9, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'hg_carrier',
      name: '교관 장갑차',
      description: '확성기를 단 장갑차. 포로 먼 곳(250)을 쏘아 주변(40)을 함께 치고, 곁(150)의 아군 공격 속도를 8% 올립니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 220, ether: 40 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 980, armor: 6, moveSpeed: 50, attackDamage: 58, attackCooldown: 1.9, attackRange: 250, sightRange: 320 },
      projectile: { style: 'shell', armorPierce: 5, speed: 620, color: BRASS, splashRadius: 40 },
      drillAura: { radius: 150, haste: 0.08 },
      visual: { hull: 'square', size: 14, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'hg_order',
      name: '구령',
      description: '지정한 곳(반경 190)의 아군이 6초 동안 이동 속도 25%, 공격 속도 18%가 빨라집니다.',
      cooldown: 22,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 190 },
      effects: [{ kind: 'drillOrder', radius: 190, move: 0.25, haste: 0.18, duration: 6 }],
      fx: { shake: 0, particles: 'sparks', color: BRASS },
      glyph: '♪',
    },
    {
      id: 'hg_volley',
      name: '집중 사격',
      description: '지정한 곳(반경 115)에 모두가 함께 쏘아 80 피해를 줍니다. 싸우는 병사들의 계급을 모두 더해 1계급마다 피해가 14씩 늘어납니다(12계급까지).',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 115 },
      effects: [{ kind: 'volleyFire', radius: 115, damage: 80, perRank: 14 }],
      fx: { shake: 0.06, particles: 'debris', color: BRASS },
      glyph: '⁙',
    },
    {
      id: 'hg_kit',
      name: '응급 처치',
      description: '지정한 곳(반경 170)의 아군이 최대 체력의 16%를 회복합니다. 진급한 병사는 두 배로 낫습니다.',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'fieldKit', radius: 170, heal: 0.16 }],
      fx: { shake: 0, particles: 'sparks', color: '#9fe3a6' },
      glyph: '✚',
    },
  ],
  deputy: {
    passive: {
      id: 'hg_deputyBasics',
      name: '기본 훈련',
      description: '하겐이 출격 전에 병사들을 한 번 더 굴립니다. 모든 병력의 최대 체력이 5%, 공격력이 3% 오릅니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.05 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'hg_deputyOrder',
      name: '구령',
      description: '지정한 곳(반경 175)의 아군이 6초 동안 이동 속도 20%, 공격 속도 15%가 빨라집니다.',
      cooldown: 32,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 175 },
      effects: [{ kind: 'drillOrder', radius: 175, move: 0.2, haste: 0.15, duration: 6 }],
      fx: { shake: 0, particles: 'sparks', color: BRASS },
      glyph: '♪',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_hgBoots',
      name: '길든 군화',
      description: '하겐의 병력 최대 체력이 랭크마다 6%, 이동 속도가 4% 늘어납니다. (하겐 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'moveSpeed', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'hg_recruit' }, { type: 'unlockUnit', unitId: 'hg_drill' }, { type: 'unlockSkill', skillId: 'hg_order' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['hg_drill'] } }, label: '방패 조교 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'hg_carrier' }, { type: 'unlockSkill', skillId: 'hg_volley' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'hg_kit' },
      { type: 'skillTweak', skillId: 'hg_order', cooldownMul: 0.85, label: '구령 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['hg_recruit'] } }, label: '신병 소총수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['hg_carrier'] } }, label: '교관 장갑차 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'hg_volley', cooldownMul: 0.8, label: '집중 사격 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['hg_carrier'] } }, label: '교관 장갑차 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '하겐의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'hg_kit', cooldownMul: 0.8, label: '응급 처치 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['hg_recruit'] } }, label: '신병 소총수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '하겐의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 하겐의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'hg_volley', cooldownMul: 0.75, label: '[극의] 집중 사격 재사용 -25%' },
    ] },
  ],
};

export default commander;
