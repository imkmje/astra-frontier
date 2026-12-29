import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 칼릭스 — 파수 기원의 둘째 사령관 (5.194). 칭호 「기록지기」. 영웅형이 아닌 일반형.
 * 정체성: 성소로 다가온 모든 것을 천 년 동안 벽에 새겨 온 돌 파수꾼. 벽이 다 차자 제 몸에 새기기 시작했다. 들어 줄 사람이 생긴 뒤로는 말이 멈추지 않는다.
 *   "참고로, 여담입니다만, 하나만 더."
 *  - 고유 장치 「적 익히기」: 적의 종류를 기억해 두면 그 종류에게 강해진다. 셋까지. (규칙은 engine/study.ts)
 *  - 패시브 「덧쓰는 기록」: 익힌 종류를 쓰러뜨릴수록 그 종류에게 더 아프다.
 *  - 궁극기 「천 년의 기록」: 익힌 종류의 적 모두의 약점이 드러난다.
 * 병력은 수가 적고 하나하나 강하다: 비석병 · 광선 사수 · 기록탑.
 */
const IDS = ['cx_stele', 'cx_ray', 'cx_tower'];
const MINE: UnitFilter = { unitIds: IDS };
const GOLD = '#ffe0a0';

const commander: CommanderDef = {
  id: 'calix',
  name: '칼릭스',
  title: '기록지기',
  origin: '파수',
  description: '“방금 그 걸음걸이, 적어도 될까요? 벌써 적었습니다.” 천 년 동안 본 것을 모두 돌에 새겨 온 파수꾼. 적의 종류를 익혀 두면 그 종류에게 더 강해집니다. 병력은 수가 적지만 하나하나 강합니다.',
  themeColor: '#9db8d9',
  order: 68,
  startingSquad: [{ unitId: 'cx_stele', count: 2 }, { unitId: 'cx_ray', count: 2 }],
  ultimate: {
    name: '천 년의 기록',
    description: '하늘에 돌판들이 책처럼 펼쳐지고, 10초 동안 전장 어디에 있든 익힌 종류의 적이 모두 약점을 드러냅니다. 받는 피해가 35% 늘고 20% 느려집니다. 돌판이 덮일 때 그동안 받은 피해의 30%를 한 번 더 받습니다(한 기에 600까지). 보스는 절반만 드러나고 마지막 피해는 10%입니다. 비어 있는 칸은 지금 가장 많은 적으로 채워집니다. 땅을 고르지 않고 바로 씁니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'openBook', duration: 10, vuln: 0.35, slow: 0.2, repay: 0.3, repayBoss: 0.1 },
    fx: { shake: 0.1, flash: false, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'study',
    name: '적 익히기',
    description: '누른 적의 종류를 익힙니다. 칼릭스의 병력은 익힌 종류에게 25% 더 큰 피해를 주고, 그 종류에게 받는 피해는 15% 줄어듭니다. 세 종류까지 기억하며, 더 익히면 가장 오래된 것을 잊습니다. 익히는 순간 주변(240)의 같은 종류가 1초 동안 멈칫합니다. 이미 익힌 종류를 다시 눌러도 멈칫합니다. 보스에게는 절반만 통합니다.',
    recharge: 14, pickRadius: 70, slots: 3, give: 0.25, guard: 0.15, gasp: 240, stun: 1,
  },
  passive: {
    id: 'cx_ink',
    name: '덧쓰는 기록',
    description: '익힌 종류의 적을 12기 쓰러뜨릴 때마다 칼릭스의 병력이 그 종류에게 주는 피해가 3%씩 늘어납니다(최대 15%).',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 적 익히기의 규칙이 바뀐다 (규칙은 engine/study.ts, id 로 갈라 넣는다)
    { id: 'cx_docOne', name: '한 우물 교리', unlockLevel: 6,
      description: '덧쓰는 기록 대신: 한 종류만 기억합니다. 그 종류에게 주는 피해가 45% 늘고, 받는 피해가 25% 줄어듭니다.',
      modifiers: [] },
    { id: 'cx_docWide', name: '두루 읽기 교리', unlockLevel: 10,
      description: '덧쓰는 기록 대신: 다섯 종류까지 기억합니다. 익힌 종류에게 주는 피해는 17% 늘고, 받는 피해는 10% 줄어듭니다.',
      modifiers: [] },
    { id: 'cx_docChain', name: '이어 읽기 교리', unlockLevel: 15,
      description: '덧쓰는 기록 대신: 익힌 종류의 적이 쓰러지면 주변(130)의 같은 종류에게 60 피해를 주고 2초 동안 30% 느리게 합니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'cx_stele',
      name: '비석병',
      description: '제 키만 한 비석을 짊어진 파수꾼. 비석을 앞으로 내리찍어 곁의 적까지 함께 때립니다. 수가 적은 대신 튼튼합니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 140, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 780, armor: 5, moveSpeed: 54, attackDamage: 50, attackCooldown: 1.5, attackRange: 46, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 50, arc: 90 } },
      visual: { hull: 'square', size: 12, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'cx_ray',
      name: '광선 사수',
      description: '문양이 새겨진 돌 틀로 금빛 광선을 쏘는 파수꾼. 멀리서(210) 적 하나를 크게 때립니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 135, ether: 15 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 340, armor: 2, moveSpeed: 56, attackDamage: 78, attackCooldown: 1.6, attackRange: 210, sightRange: 290 },
      projectile: { style: 'beam', speed: 0, color: GOLD, fromY: 2.3 },
      visual: { hull: 'triangle', size: 10, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'cx_tower',
      name: '기록탑',
      description: '세 다리로 걷는 돌탑. 꼭대기의 돌판에서 굵은 광선을 쏘아 맞은 자리 주변(60)까지 태우고, 곁(160)의 아군 사거리를 8% 늘려 줍니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 290, ether: 60 },
      buildTime: 12,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1350, armor: 5, moveSpeed: 40, attackDamage: 170, attackCooldown: 2.6, attackRange: 260, sightRange: 340 },
      projectile: { style: 'beam', speed: 0, color: GOLD, splashRadius: 60, fromY: 7.4 },
      aura: { id: 'aura_cxTower', radius: 160, modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.08 }] },
      visual: { hull: 'square', size: 17, locomotion: 'legs' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'cx_rubbing',
      name: '탁본',
      description: '지정한 곳(반경 115)에 거대한 돌판이 내리찍힙니다. 적에게 170 피해를 주고 3초 동안 30% 느리게 합니다. 익힌 종류의 적은 260 피해를 받습니다.',
      cooldown: 16,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 115 },
      effects: [{ kind: 'rubbing', radius: 115, damage: 170, known: 260, slow: 0.3, sec: 3 }],
      fx: { shake: 0.02, particles: 'debris', color: GOLD },
      glyph: '▣',
    },
    {
      id: 'cx_note',
      name: '주석 달기',
      description: '지정한 곳에서 가장 큰 적 하나에 금빛 글을 새깁니다. 8초 동안 그 적이 받는 피해가 45% 늘고, 주변(200)의 같은 종류도 절반(22.5%)만큼 늘어납니다. 보스는 25%만 늘어납니다.',
      cooldown: 20,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'notate', pick: 90, spread: 200, vuln: 0.45, boss: 0.25, sec: 8 }],
      fx: { shake: 0, particles: 'energy', color: GOLD },
      glyph: '✎',
    },
    {
      id: 'cx_slabs',
      name: '옛 기록 펼치기',
      description: '지정한 곳(반경 180)의 아군 주변에 돌판이 돌기 시작합니다. 10초 동안 최대 체력 18%의 보호막을 얻고 공격 속도가 25% 빨라집니다.',
      cooldown: 24,
      etherCost: 35,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'slabs', radius: 180, shield: 0.18, haste: 0.2, sec: 10 }],
      fx: { shake: 0, particles: 'energy', color: GOLD },
      glyph: '❏',
    },
  ],
  deputy: {
    passive: {
      id: 'cx_deputyRead',
      name: '미리 읽어 둔 기록',
      description: '칼릭스가 적의 기록을 미리 읽어 줍니다. 모든 병력의 공격력이 5%, 사거리가 3% 늘어납니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }, { stat: 'attackRange', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'cx_deputyNote',
      name: '주석 달기',
      description: '지정한 곳에서 가장 큰 적 하나에 금빛 글을 새깁니다. 7초 동안 그 적이 받는 피해가 35% 늘고, 주변(180)의 같은 종류도 절반만큼 늘어납니다. 보스는 20%만 늘어납니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'notate', pick: 90, spread: 180, vuln: 0.35, boss: 0.2, sec: 7 }],
      fx: { shake: 0, particles: 'energy', color: GOLD },
      glyph: '✎',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_cxLens',
      name: '갈아 낸 문양',
      description: '칼릭스의 병력 공격력이 랭크마다 6%, 최대 체력이 5% 늘어납니다. (칼릭스 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '◈',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'cx_ray' }, { type: 'unlockUnit', unitId: 'cx_stele' }, { type: 'unlockSkill', skillId: 'cx_rubbing' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['cx_stele'] } }, label: '비석병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'cx_tower' }, { type: 'unlockSkill', skillId: 'cx_note' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'cx_slabs' },
      { type: 'skillTweak', skillId: 'cx_rubbing', cooldownMul: 0.85, label: '탁본 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['cx_ray'] } }, label: '광선 사수 공격력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['cx_tower'] } }, label: '기록탑 공격력 +8%' },
      { type: 'skillTweak', skillId: 'cx_note', cooldownMul: 0.8, label: '주석 달기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['cx_tower'] } }, label: '기록탑 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '칼릭스의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'cx_slabs', cooldownMul: 0.8, label: '옛 기록 펼치기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: { unitIds: ['cx_ray'] } }, label: '광선 사수 공격 속도 +9%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.05, filter: MINE }, label: '칼릭스의 병력 사거리 +5%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 칼릭스의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'cx_rubbing', cooldownMul: 0.75, label: '[극의] 탁본 재사용 -25%' },
    ] },
  ],
};

export default commander;
