import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 바칸트 — 태양족의 교대를 기다리는 갑옷 (6.4). 영웅형이 아닌 일반형. 이름은 vacant(비어 있는).
 * 정체성: 입은 이가 떠난 뒤로도 순찰을 도는 거울 도시 의장대의 갑옷. 이제는 기다리는 대신 제 안에 산 사람을 들여 지킨다.
 *   "순찰 이상 없음. 교대자, 아직 없음."
 *  - 고유 장치 「입혀 주기」: 아군을 누르면 빈 갑옷이 달려가 감싸고, 다시 누르면 내려 따로 싸운다. (규칙은 engine/wear.ts)
 *  - 패시브 「닦아 둔 갑옷」: 빈 갑옷의 보호막이 두 배 빨리 찬다.
 *  - 궁극기 「돌아온 의장대」: 모든 병력이 빛의 갑옷을 입고 나아간다.
 * 소개 글에는 해와 아귀의 비밀을 적지 않는다.
 * 병력: 빈 갑옷 · 거울 창수 · 의장 기수.
 */
const IDS = ['vc_armor', 'vc_lancer', 'vc_bearer'];
const MINE: UnitFilter = { unitIds: IDS };
const ARMOR: UnitFilter = { unitIds: ['vc_armor'] };
const GOLD = '#f2cf7a';
const SKY = '#8fb8ff';

const commander: CommanderDef = {
  id: 'vacant',
  name: '바칸트',
  title: '교대를 기다리는 갑옷',
  origin: '항성',
  description: '“순찰 이상 없음. 교대자, 아직 없음.” 태양족의 거울 도시를 지키던 의장대의 갑옷입니다. 입은 이는 오래전에 떠났고, 돌아올 때까지 순찰하라는 명령만 안에 남았습니다. 빈 갑옷을 아군에게 입혀 지키고, 필요하면 벗겨서 따로 싸우게 합니다.',
  themeColor: GOLD,
  order: 73,
  startingSquad: [{ unitId: 'vc_armor', count: 2 }, { unitId: 'vc_lancer', count: 2 }],
  ultimate: {
    name: '돌아온 의장대',
    description: '떠났던 의장대가 빛으로 돌아와 내 병력 모두의 곁에 섭니다. 14초 동안 모든 병력이 최대 체력의 35%만큼 피해를 막는 빛의 갑옷을 입고 15% 빨라집니다. 끝나는 순간, 남은 갑옷의 40%가 병력마다 주변(120)의 적에게 피해로 터집니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'guardReturn', sec: 14, shield: 0.35, speed: 0.15, burst: 0.4, radius: 120 },
    fx: { shake: 0.2, flash: false, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'wear',
    name: '입혀 주기',
    description: '버튼을 누른 뒤 아군 하나를 누르면, 가까운 빈 갑옷(600 안)이 달려가 그 병력을 감쌉니다. 입고 있는 동안 갑옷의 체력이 먼저 닳고 공격력이 40% 늘어납니다. 갑옷이 부서져도 안의 병력은 다치지 않습니다. 입은 병력을 다시 누르면 갑옷이 내려 남은 체력으로 따로 싸웁니다. 동맹 병력에게도 입힐 수 있고, 5초마다 쓸 수 있습니다.',
    recharge: 5, pick: 70, reach: 600, attack: 0.4,
  },
  passive: {
    id: 'vc_polished',
    name: '닦아 둔 갑옷',
    description: '빈 갑옷이 따로 싸울 때 보호막이 두 배 빨리 찹니다.',
    modifiers: [{ stat: 'shieldRegen', op: 'mul', value: 1, filter: ARMOR }],
  },
  doctrines: [
    // 수치가 아니라 입히는 법이 바뀐다 (규칙은 engine/wear.ts, id 로 갈라 넣는다)
    { id: 'vc_docFitted', name: '맞춤 갑옷 교리', unlockLevel: 6,
      description: '닦아 둔 갑옷 대신: 갑옷을 입은 병력의 공격력이 80% 늘어납니다. 대신 한 번에 한 병력만 입을 수 있고, 다른 병력에게 입히면 먼저 입은 갑옷은 내립니다.',
      modifiers: [] },
    { id: 'vc_docLayer', name: '겹쳐 입기 교리', unlockLevel: 10,
      description: '닦아 둔 갑옷 대신: 한 병력이 갑옷을 두 벌까지 겹쳐 입습니다. 대신 공격력은 한 벌마다 25%씩 늘어납니다.',
      modifiers: [] },
    { id: 'vc_docHollow', name: '빈 채로 교리', unlockLevel: 15,
      description: '닦아 둔 갑옷 대신: 빈 갑옷의 최대 체력과 공격력이 25% 늘어납니다. 대신 갑옷을 입힐 수 없습니다. 아군을 누르면 가까운 빈 갑옷 셋이 그 곁으로 달려가고, 5초 동안 받는 피해가 30% 줄어듭니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.25, filter: ARMOR }, { stat: 'attackDamage', op: 'mul', value: 0.25, filter: ARMOR }] },
  ],
  units: [
    {
      id: 'vc_armor',
      name: '빈 갑옷',
      description: '안이 비어 있는 의장대의 갑옷. 앞줄에서 미늘창으로 가까운 적을 벱니다. [입혀 주기]로 아군에게 입힐 수 있습니다. 누가 입고 있어도 병력 수에 들어갑니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 95, ether: 0 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 690, armor: 4, moveSpeed: 56, attackDamage: 31, attackCooldown: 1.1, attackRange: 42, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 46, arc: 80 } },
      visual: { hull: 'hexagon', size: 12, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'vc_lancer',
      name: '거울 창수',
      description: '거울을 단 긴 창으로 빛을 모아 멀리서(200) 쏘는 병사. 몸이 약하니 갑옷을 입히기 좋습니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 90, ether: 10 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 240, armor: 1, moveSpeed: 58, attackDamage: 51, attackCooldown: 1.4, attackRange: 200, sightRange: 290 },
      projectile: { style: 'beam', speed: 0, color: GOLD },
      visual: { hull: 'circle', size: 10, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'vc_bearer',
      name: '의장 기수',
      description: '의장대의 깃발을 세워 든 큰 갑옷. 깃대로 주변(64)의 적을 후려치고, 곁(150)의 아군 공격력을 6% 올립니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 240, ether: 45 },
      buildTime: 12,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1400, armor: 5, moveSpeed: 46, attackDamage: 74, attackCooldown: 1.5, attackRange: 60, sightRange: 290 },
      aura: { id: 'aura_vcBearer', radius: 150, modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.06 }] },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 64, arc: 120 } },
      visual: { hull: 'hexagon', size: 17, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'vc_present',
      name: '받들어 창',
      description: '지정한 방향(길이 360, 폭 80)으로 빛의 창이 줄지어 지나가며 적에게 190 피해를 줍니다.',
      cooldown: 16,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'line', width: 80, length: 360 },
      effects: [{ kind: 'presentArms', length: 360, width: 80, damage: 190 }],
      fx: { shake: 0.12, particles: 'energy', color: GOLD },
      glyph: '⋔',
    },
    {
      id: 'vc_relief',
      name: '근무 교대',
      description: '지정한 곳(반경 160)의 아군과 적 사이에 빛의 갑옷이 끼어듭니다. 아군이 5초 동안 받는 피해가 35% 줄어듭니다.',
      cooldown: 22,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'relief', radius: 160, cut: 0.35, sec: 5 }],
      fx: { shake: 0.05, particles: 'energy', color: SKY },
      glyph: '⛨',
    },
    {
      id: 'vc_polish',
      name: '거울 닦기',
      description: '지정한 곳(반경 150)에 거울의 빛을 비춥니다. 눈이 부신 적은 4초 동안 공격이 절반은 빗나갑니다. 보스는 빗나가지 않는 대신 이동과 공격이 30% 느려집니다.',
      cooldown: 24,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'blindLight', radius: 150, sec: 4, slow: 0.3 }],
      fx: { shake: 0.05, particles: 'energy', color: GOLD },
      glyph: '◎',
    },
  ],
  deputy: {
    passive: {
      id: 'vc_deputyPatrol',
      name: '순찰 일지',
      description: '바칸트가 밤마다 전선을 한 바퀴 돕니다. 모든 병력의 장갑이 1, 최대 체력이 3% 늘어납니다.',
      modifiers: [{ stat: 'armor', op: 'add', value: 1 }, { stat: 'maxHp', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'vc_deputyRelief',
      name: '근무 교대',
      description: '지정한 곳(반경 150)의 아군과 적 사이에 빛의 갑옷이 끼어듭니다. 아군이 5초 동안 받는 피해가 28% 줄어듭니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'relief', radius: 150, cut: 0.28, sec: 5 }],
      fx: { shake: 0.05, particles: 'energy', color: SKY },
      glyph: '⛨',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_vcPlate',
      name: '금박 덧대기',
      description: '바칸트의 병력 최대 체력이 단계마다 7%, 공격력이 5% 늘어납니다. (바칸트 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.07, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '▣',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'vc_armor' }, { type: 'unlockUnit', unitId: 'vc_lancer' }, { type: 'unlockSkill', skillId: 'vc_present' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: { unitIds: ['vc_lancer'] } }, label: '거울 창수 공격력 +6%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'vc_bearer' }, { type: 'unlockSkill', skillId: 'vc_relief' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'vc_polish' },
      { type: 'skillTweak', skillId: 'vc_present', cooldownMul: 0.85, label: '받들어 창 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: ARMOR }, label: '빈 갑옷 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['vc_lancer'] } }, label: '거울 창수 공격력 +8%' },
      { type: 'skillTweak', skillId: 'vc_relief', cooldownMul: 0.85, label: '근무 교대 재사용 -15%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['vc_bearer'] } }, label: '의장 기수 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '바칸트의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'vc_polish', cooldownMul: 0.8, label: '거울 닦기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['vc_bearer'] } }, label: '의장 기수 최대 체력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: ARMOR }, label: '빈 갑옷 공격력 +8%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 바칸트의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'vc_present', cooldownMul: 0.75, label: '[극의] 받들어 창 재사용 -25%' },
    ] },
  ],
};

export default commander;
