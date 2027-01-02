import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 요람 — 개척 연합의 등불을 켜는 관리 지능 (6.3). 6장에서 싸운 요람호의 관리 지능 그대로다. 영웅형이 아닌 일반형.
 * 정체성: 이백 년 동안 사람을 재우던 지능이 이번에는 깨우는 일을 하러 나왔다. 번호로 부르다가 이름으로 고쳐 말한다.
 *   "001번… 아닙니다. 선장님. 등불을 켜 두었습니다."
 *  - 고유 장치 「냉동실」: 쓰러질 병력이 얼음 침대에 담기고, 원하는 때 한꺼번에 깨어난다. (규칙은 engine/coldRoom.ts)
 *  - 패시브 「등불」: 적이 곁에 없는 병력이 회복한다.
 *  - 궁극기 「전원 기상」: 침대를 가득 채워 모두 깨운다.
 * 병력: 선체 경비기 · 격실 문지기 · 돌봄 기계 · 격납고 보행기. 요람호의 정비 기계들이다.
 */
const IDS = ['yr_guard', 'yr_keeper', 'yr_nurse', 'yr_hangar'];
const MINE: UnitFilter = { unitIds: IDS };
const LAMP = '#ffc978';
const ICE = '#a9e6ff';

const commander: CommanderDef = {
  id: 'yoram',
  name: '요람',
  title: '등불을 켜는 관리 지능',
  origin: '강철',
  description: '“001번… 아닙니다. 선장님. 등불을 켜 두었습니다.” 첫 개척선 요람호를 이백 년 동안 지킨 관리 지능입니다. 쓰러질 만큼 다친 병력을 얼음 침대에 재워 두었다가, 원하는 때와 곳에서 한꺼번에 깨웁니다. 많이 모아 깨울수록 강합니다.',
  themeColor: LAMP,
  order: 72,
  startingSquad: [{ unitId: 'yr_guard', count: 3 }, { unitId: 'yr_keeper', count: 1 }],
  ultimate: {
    name: '전원 기상',
    description: '요람호의 얼음 침대 여덟 개가 고른 곳에 내려와 열립니다. 잠든 병력이 모두 체력을 가득 채운 채 깨어나고, 남는 침대에서는 선체 경비기가 나옵니다. 깨어난 병력은 8초 동안 받는 피해가 30% 줄어듭니다. 이때 나온 경비기는 30초 뒤 배로 돌아갑니다.',
    targeting: { type: 'point', previewRadius: 110 },
    effects: [],
    special: { kind: 'allRise', count: 8, guard: 8, cut: 0.3, stay: 30 },
    fx: { shake: 0.2, flash: false, particles: 'energy', color: LAMP },
  },
  mechanic: {
    type: 'coldRoom',
    name: '냉동실',
    description: '쓰러질 만큼 맞은 병력이 쓰러지는 대신 얼음 침대에 담겨 실려 갑니다(침대 8개). 막대가 차면(40초) 버튼을 누른 뒤 아군 주변(500)을 누르세요. 잠든 병력이 체력 60%로 한꺼번에 깨어나고, 6초 동안 공격력이 함께 깨어난 수마다 5%씩(최대 40%) 늘어납니다. 깨어난 병력은 90초 동안 다시 담기지 않습니다.',
    recharge: 40, beds: 8, reach: 500, hp: 0.6, boost: 0.05, boostMax: 0.4, boostSec: 6, again: 90,
  },
  passive: {
    id: 'yr_lamp',
    name: '등불',
    description: '적이 주변(300)에 없고 3초 동안 맞지 않은 요람의 병력이 1초마다 최대 체력의 1.5%를 회복합니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 재우고 깨우는 법이 바뀐다 (규칙은 engine/coldRoom.ts, id 로 갈라 넣는다)
    { id: 'yr_docDeep', name: '깊은 잠 교리', unlockLevel: 6,
      description: '등불 대신: 잠든 병력이 체력을 가득 채운 채 깨어납니다. 대신 침대가 5개로 줄어듭니다.',
      modifiers: [] },
    { id: 'yr_docEarly', name: '이른 기상 교리', unlockLevel: 10,
      description: '등불 대신: 막대가 20초 만에 찹니다. 대신 잠든 병력이 체력 40%로 깨어나고, 공격력은 늘어나지 않습니다.',
      modifiers: [] },
    { id: 'yr_docPatrol', name: '야간 순찰 교리', unlockLevel: 15,
      description: '등불 대신: 잠든 병력 하나마다 전장에 있는 요람의 병력 공격력이 2%씩 늘어납니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'yr_guard',
      name: '선체 경비기',
      description: '요람호 복도를 지키던 경비 기계. 가슴의 둥근 등을 켜고 걸으며, 조금 떨어진 곳(170)에서 쏩니다. 값이 싸고 빨리 나옵니다.',
      side: 'player',
      tags: ['infantry', 'mech'],
      cost: { alloy: 75, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 330, armor: 2, moveSpeed: 60, attackDamage: 24, attackCooldown: 0.8, attackRange: 170, sightRange: 270 },
      projectile: { style: 'tracer', speed: 640, color: LAMP, trailLength: 12 },
      visual: { hull: 'square', size: 10, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'yr_keeper',
      name: '격실 문지기',
      description: '배의 격실 문을 통째로 들고 다니는 정비 기계. 앞줄에서 버티며, 두꺼운 문으로 주변(54)의 적을 후려칩니다.',
      side: 'player',
      tags: ['armored', 'mech'],
      cost: { alloy: 125, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1120, armor: 5, moveSpeed: 50, attackDamage: 34, attackCooldown: 1.1, attackRange: 44, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: LAMP, cleave: { radius: 54, arc: 90 } },
      visual: { hull: 'hexagon', size: 14, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'yr_nurse',
      name: '돌봄 기계',
      description: '이백 년 동안 침대 412개를 돌본 기계. 공격하지 않고, 주변(160)에서 가장 많이 다친 아군을 1초마다 14씩 고칩니다.',
      side: 'player',
      tags: ['support', 'mech'],
      cost: { alloy: 120, ether: 20 },
      buildTime: 8,
      unlockLevel: 2,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 480, armor: 1, moveSpeed: 58, attackDamage: 0, attackCooldown: 1, attackRange: 150, healPerSecond: 14, healRange: 160, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: ICE },
      visual: { hull: 'circle', size: 11, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'yr_hangar',
      name: '격납고 보행기',
      description: '요람호 격납고의 짐 나르던 보행기. 두 팔의 굴착 대포로 먼 곳(190)을 때리고, 맞은 곳 주변(46)까지 피해를 줍니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored', 'mech'],
      cost: { alloy: 270, ether: 50 },
      buildTime: 13,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1700, armor: 6, moveSpeed: 42, attackDamage: 74, attackCooldown: 1.5, attackRange: 190, sightRange: 320 },
      projectile: { style: 'shell', speed: 560, color: LAMP, splashRadius: 46, trailLength: 20 },
      visual: { hull: 'hexagon', size: 19, turret: { length: 20, width: 8, barrels: 2 }, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'yr_coolant',
      name: '냉각수',
      description: '지정한 곳(반경 130)에 냉동실의 냉각수를 터뜨립니다. 적에게 110 피해를 주고 4초 동안 35% 느리게 합니다.',
      cooldown: 16,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 130 },
      effects: [{ kind: 'coolant', radius: 130, damage: 110, slow: 0.35, sec: 4 }],
      fx: { shake: 0.08, particles: 'energy', color: ICE },
      glyph: '❄',
    },
    {
      id: 'yr_hatch',
      name: '비상 격벽',
      description: '지정한 곳에 배의 격벽(폭 220, 체력 900)을 7초 동안 세웁니다. 격벽은 가장 가까운 적 쪽을 막아서고, 걷는 적과 날아오는 공격을 막습니다. 아군은 자유롭게 지나가고 벽 너머로 쏩니다.',
      cooldown: 24,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'hatch', half: 110, hp: 900, sec: 7 }],
      fx: { shake: 0.1, particles: 'energy', color: LAMP },
      glyph: '▤',
    },
    {
      id: 'yr_name',
      name: '이름 부르기',
      description: '어디에 있든 가장 많이 다친 아군 셋의 이름을 부릅니다. 셋 모두 최대 체력의 35%를 회복합니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'callName', count: 3, heal: 0.35 }],
      fx: { shake: 0, particles: 'energy', color: LAMP },
      glyph: '☼',
    },
  ],
  deputy: {
    passive: {
      id: 'yr_deputyRoster',
      name: '승무원 명부',
      description: '병력마다 이름표가 붙고 몸 상태가 명부에 적힙니다. 모든 병력의 최대 체력이 5%, 공격력이 2% 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.05 }, { stat: 'attackDamage', op: 'mul', value: 0.02 }],
    },
    skill: {
      id: 'yr_deputyCoolant',
      name: '냉각수',
      description: '지정한 곳(반경 120)에 냉동실의 냉각수를 터뜨립니다. 적에게 85 피해를 주고 3초 동안 30% 느리게 합니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'coolant', radius: 120, damage: 85, slow: 0.3, sec: 3 }],
      fx: { shake: 0.08, particles: 'energy', color: ICE },
      glyph: '❄',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_yrHull',
      name: '선체 정비',
      description: '요람의 병력 최대 체력이 단계마다 7%, 공격력이 5% 늘어납니다. (요람 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.07, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '▣',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'yr_guard' }, { type: 'unlockUnit', unitId: 'yr_keeper' }, { type: 'unlockSkill', skillId: 'yr_coolant' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'yr_nurse' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'yr_hangar' }, { type: 'unlockSkill', skillId: 'yr_hatch' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'yr_name' },
      { type: 'skillTweak', skillId: 'yr_coolant', cooldownMul: 0.85, label: '냉각수 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['yr_guard'] } }, label: '선체 경비기 공격력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['yr_keeper'] } }, label: '격실 문지기 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'yr_hatch', cooldownMul: 0.85, label: '비상 격벽 재사용 -15%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['yr_hangar'] } }, label: '격납고 보행기 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '요람의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'yr_name', cooldownMul: 0.8, label: '이름 부르기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'healPerSecond', op: 'mul', value: 0.15, filter: { unitIds: ['yr_nurse'] } }, label: '돌봄 기계 회복량 +15%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['yr_hangar'] } }, label: '격납고 보행기 공격력 +8%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 요람의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'yr_coolant', cooldownMul: 0.75, label: '[극의] 냉각수 재사용 -25%' },
    ] },
  ],
};

export default commander;
