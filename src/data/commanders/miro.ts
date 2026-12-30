import type { CommanderDef } from '../../engine/types';

/**
 * 미로 — 위상 기원 네 번째 사령관 (5.16). 칭호 「틈 장난꾼」.
 * 정체성: 접힌 공간을 장난감처럼 갖고 노는 이십 대. 전장을 자기가 지은 미로로 여긴다. 놀리지만 다정하다.
 * 베일이 공간을 접어 "내 병력"을 옮기고, 오르가 시간을, 이온이 틈을 벤다면, 미로는 "적"을 옮긴다:
 * 길목에 덫을 깔아 밟은 적을 삼키고, 내가 고른 출구(집결지의 사격장)로 뱉어 낸다. 나온 적은 잠깐 어지럽다.
 */
const IDS = ['mr_scout', 'mr_refractor', 'mr_warden'];
const MR = { unitIds: IDS };
const CYAN = '#7fe9ff';

const commander: CommanderDef = {
  id: 'miro',
  name: '미로',
  title: '틈 장난꾼',
  origin: '위상',
  description: '접힌 공간을 장난감처럼 갖고 노는 젊은 위상 사령관. 길목마다 보이지 않는 틈을 깔아 두고, 밟은 적을 삼켜 자기가 고른 출구로 뱉어 냅니다. 어리둥절한 채 굴러 나온 적 앞에는 늘 미로의 사수들이 기다리고 있습니다.',
  themeColor: CYAN,
  order: 37,
  startingSquad: [{ unitId: 'mr_scout', count: 4 }, { unitId: 'mr_refractor', count: 2 }],
  ultimate: {
    name: '접힌 저편',
    description: '고른 곳 주변(260)의 적을 가까운 순으로 20기까지 6초 동안 다른 차원으로 보냅니다. 보내진 적은 전장에서 사라져 움직이지도 쏘지도 맞지도 않습니다. 6초 뒤 출구(놓지 않았으면 제자리)로 돌아오며 최대 체력의 45%를 잃고 1.5초 동안 어지럽습니다. 남은 체력이 45% 이하인 적은 돌아오지 못하고 쓰러집니다. 보스·큰 적은 보내지 못하는 대신 6초 동안 50% 느려지고 받는 피해가 20% 늘어납니다.',
    targeting: { type: 'point', previewRadius: 260 },
    effects: [{ kind: 'banish', radius: 260, duration: 6, max: 20, hpLoss: 0.45, daze: 1.5, bossSec: 6, bossSlow: 0.5, bossTaken: 0.2 }],
    fx: { shake: 0.35, flash: true, particles: 'energy', color: CYAN },
  },
  mechanic: {
    type: 'riftTrap',
    name: '틈 덫',
    description: '충전(18초)이 차면 아군 곁(560 안)에 보이지 않는 틈 덫을 놓습니다(최대 5개, 넘으면 가장 오래된 덫이 닫힘). 덫을 밟은 적은 틈에 삼켜졌다가 출구로 굴러 나와 1.5초 동안 어지럽습니다(움직이지도 쏘지도 못함). 덫 하나는 4마리를 삼키면 닫혀 18초 뒤 다시 열립니다. 큰 적·보스·정해진 길을 따라가는 적은 삼키지 못하고 2초 동안 느려집니다. 출구는 하나이며 장치 단추로 아무 때나 옮길 수 있습니다(놓지 않았으면 집결지). 출구를 옮기면 6초 동안 잠겨, 그동안 삼킨 적은 틈 속에서 기다립니다.',
    trapId: 'mr_trap',
    exitId: 'mr_exit',
    recharge: 18,
    maxDistance: 560,
    maxTraps: 5,
    radius: 42,
    capacity: 4,
    reopen: 18,
    daze: 1.5,
    bigSlow: 2,
    lock: 6,
  },
  passive: {
    id: 'mr_sidestep',
    name: '틈새 걸음',
    description: '미로의 병력은 위상 회피가 8초가 아니라 6초마다 돌아오고, 이동 속도가 5% 빠릅니다.',
    modifiers: [{ stat: 'phaseEvade', op: 'add', value: -2, filter: MR }, { stat: 'moveSpeed', op: 'mul', value: 0.05, filter: MR }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 틈 덫이 삼킨 적을 다루는 방식이 바뀐다 (규칙은 engine/miroDoc.ts · rift.ts, id 로 갈라 넣는다)
    { id: 'mr_docLure', name: '돌려보내기 교리', unlockLevel: 6,
      description: '틈새 걸음 대신: 덫에 삼킨 적을 출구로 보내지 않고, 덫에서 기지 반대쪽으로 480 떨어진 곳에 뱉습니다. 나온 적은 2.5초 동안 어지럽고, 틈에 짓눌려 15초 동안 받는 피해가 50% 늘어납니다. 내 사격장으로 오지 않는 대신 먼 길을 다시 걸어와야 합니다. 버티는 싸움에 알맞습니다.',
      modifiers: [] },
    { id: 'mr_docMirror', name: '떠도는 덫 교리', unlockLevel: 10,
      description: '틈새 걸음 대신: 틈 정찰기마다 작은 틈을 싣고 다닙니다. 12초마다 가까운(150) 적 1기를 삼켜 출구로 보냅니다(덫이 삼키지 못하는 큰 적·보스는 못 삼킴). 그 대신 땅에 놓는 덫은 2개까지입니다.',
      modifiers: [] },
    { id: 'mr_docLabyrinth', name: '모아 뱉기 교리', unlockLevel: 15,
      description: '틈새 걸음 대신: 삼킨 적을 곧바로 내보내지 않고 틈 속에 모아 둡니다. 6마리가 모이거나 처음 삼킨 지 8초가 지나면 한꺼번에 출구로 뱉고, 좁은 틈에 짓눌린 적은 함께 나온 수 × 5%(최대 30%)만큼 최대 체력을 잃습니다. 그 대신 한 무리가 한꺼번에 쏟아져 나옵니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'mr_scout',
      name: '틈 정찰기',
      description: '접힌 공간 위를 미끄러지는 작고 빠른 정찰기. 적의 눈앞에서 알짱거리다 덫 쪽으로 끌고 옵니다. 몸이 가볍습니다.',
      side: 'player',
      tags: ['vehicle', 'light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 370, armor: 1, moveSpeed: 100, attackDamage: 21, attackCooldown: 0.7, attackRange: 150, sightRange: 320 },
      projectile: { style: 'tracer', speed: 900, color: '#a8f6ff', trailLength: 10 },
      visual: { hull: 'triangle', size: 10, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'mr_refractor',
      name: '굴절 사수',
      description: '빛을 한 번 접어 꺾어 쏘는 사수. 멀리서 쏘고, 어지러운 적에게는 피해가 30% 더 들어갑니다.',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 90, ether: 10 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 450, armor: 1, moveSpeed: 56, attackDamage: 35, attackCooldown: 1.1, attackRange: 230, sightRange: 300 },
      projectile: { style: 'beam', speed: 0, color: CYAN, trailLength: 0, dazedBonus: 0.3 },
      visual: { hull: 'diamond', size: 11, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'mr_warden',
      name: '위상 문지기',
      description: '출구 앞을 지키는 두꺼운 문짝 같은 보행기. 굴러 나온 적을 가까이서 후려치고, 앞줄에서 오래 버팁니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 150, ether: 20 },
      buildTime: 10,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 1500, armor: 4, moveSpeed: 46, attackDamage: 38, attackCooldown: 1.1, attackRange: 70, sightRange: 260 },
      projectile: { style: 'beam', speed: 0, color: CYAN, trailLength: 0, splashRadius: 36 },
      visual: { hull: 'hexagon', size: 15, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'mr_rewind',
      name: '되돌리기',
      description: '지정 구역(120)의 적을 왔던 쪽으로 320만큼 되돌려 보내고 0.8초 어지럽힙니다. 큰 적·보스·정해진 길을 따라가는 적은 옮기지 못하고 2초 동안 느려집니다.',
      cooldown: 32,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'sendBack', radius: 120, distance: 320, daze: 0.8, slow: 2 }],
      fx: { shake: 0.15, particles: 'energy', color: CYAN },
      glyph: '↶',
    },
    {
      id: 'mr_fold',
      name: '접힌 길',
      description: '누른 곳과 그 앞 520 떨어진 곳을 6초 동안 잇습니다. 시작점(70)에 들어선 내 병력은 곧바로 끝점으로 건너갑니다. 끌어서 방향을 정할 수 있습니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'line', length: 520, width: 70 },
      effects: [{ kind: 'foldPath', length: 520, radius: 70, duration: 6 }],
      fx: { shake: 0.08, particles: 'energy', color: CYAN },
      glyph: '⇝',
    },
    {
      id: 'mr_dizzy',
      name: '어지럼 파동',
      description: '지정 구역(140)의 적이 1.8초 동안 어지러워 움직이지도 쏘지도 못합니다(보스는 더 짧게).',
      cooldown: 45,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 140 },
      effects: [{ kind: 'daze', radius: 140, seconds: 1.8 }],
      fx: { shake: 0.12, particles: 'energy', color: '#bff6ff' },
      glyph: '◎',
    },
  ],
  deputy: {
    passive: {
      id: 'mr_deputyStep',
      name: '헛걸음',
      description: '모든 아군의 이동 속도가 6% 빨라지고 받는 피해가 3% 줄어듭니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'damageTaken', op: 'mul', value: -0.03 }],
    },
    skill: {
      id: 'mr_deputyDizzy',
      name: '어지럼 파동',
      description: '지정 구역(110)의 적이 1.3초 동안 어지러워 움직이지도 쏘지도 못합니다(보스는 더 짧게).',
      cooldown: 45,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'daze', radius: 110, seconds: 1.3 }],
      fx: { shake: 0.1, particles: 'energy', color: '#bff6ff' },
      glyph: '◎',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_mrLens',
      name: '틈 렌즈 연마',
      description: '미로의 병력 공격력이 단계마다 5%, 최대 체력이 5% 늘어납니다. (미로 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.05, filter: MR }, { stat: 'maxHp', op: 'mul', value: 0.05, filter: MR }],
      glyph: '◇',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'mr_scout' }, { type: 'unlockUnit', unitId: 'mr_refractor' }, { type: 'unlockSkill', skillId: 'mr_rewind' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'mr_warden' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockSkill', skillId: 'mr_fold' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['mr_warden'] } }, label: '위상 문지기 최대 체력 +10%' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'mr_dizzy' },
      { type: 'skillTweak', skillId: 'mr_rewind', cooldownMul: 0.85, label: '되돌리기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['mr_scout'] } }, label: '틈 정찰기 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['mr_refractor'] } }, label: '굴절 사수 공격력 +10%' },
      { type: 'skillTweak', skillId: 'mr_fold', cooldownMul: 0.8, label: '접힌 길 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['mr_warden'] } }, label: '위상 문지기 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MR }, label: '미로의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'mr_dizzy', effectScale: 1.25, label: '어지럼 파동 시간 +25%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MR }, label: '미로의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MR }, label: '[극의] 미로의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'mr_dizzy', cooldownMul: 0.75, label: '[극의] 어지럼 파동 재사용 -25%' },
    ] },
  ],
};

export default commander;
