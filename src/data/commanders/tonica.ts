import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 토니카 — 잔향 기원 다섯째 사령관 (5.32). 칭호 「합창 지휘자」. 영웅형이 아닌 일반형.
 * 정체성: 무너진 변경 음악당의 마지막 지휘자. 공연 한가운데 재앙이 덮쳐 악단과 함께 메아리가 되었다.
 *   음악이 멈추면 모두 흩어질까 두려워 지휘를 멈추지 못하고, 전장을 무대로 여긴다. 차분하고 정확한 말투, 박자와 쉼표에 집착한다.
 *  - 고유 장치 「박자」: 전투 내내 박(0.75초)이 흐르고 네 박이 한 마디(3초). 마디 첫 박(강박)마다 내 병력 모두의 다음 공격 피해가 35% 늘어납니다.
 *    악장 바꾸기(12초): 알레그로(공격 속도 +20%, 받는 피해 +10%) ↔ 아다지오(받는 피해 -20%, 이동 속도 -15%, 초당 체력 0.6% 회복).
 *    포르티시모(막대 40초): 8박 동안 박마다 토니카 병력 곁(200)의 적에게 음파 25 (적마다 한 번).
 *  - 궁극기 「레퀴엠」: 20초 동안 모든 박이 강박. 박마다 지도 위 적 모두에게 22 피해, 쓰러진 적은 음표가 되어 곁의 병력에 보호막.
 * 병력은 메아리가 된 악단: 합창 망령 · 현의 기사 · 팀파니 거상.
 */
const IDS = ['tn_choir', 'tn_string', 'tn_timpani'];
const MINE: UnitFilter = { unitIds: IDS };
const TEAL = '#8fdccf';
const WAVE = '#7fe0d0';
const PALE = '#e6fff8';
const NOTE = '#ffe6a0';

const commander: CommanderDef = {
  id: 'tonica',
  name: '토니카',
  title: '합창 지휘자',
  origin: '잔향',
  description: '“쉼표도 음악입니다. 다만, 길어지면 안 됩니다.” 무너진 변경 음악당의 마지막 지휘자. 공연 한가운데 재앙이 덮쳐 악단과 함께 메아리가 되었습니다. 음악이 멈추면 모두 흩어질까 두려워 지휘봉을 내려놓지 못합니다. 전장에는 늘 박자가 흐르고, 마디의 첫 박(강박)마다 내 병력의 다음 공격이 강해집니다. 악장을 바꿔 빠르게 몰아치거나 느리게 버팁니다.',
  themeColor: TEAL,
  order: 43,
  startingSquad: [{ unitId: 'tn_choir', count: 4 }, { unitId: 'tn_string', count: 1 }],
  ultimate: {
    name: '레퀴엠',
    description: '토니카가 마지막 악장을 지휘합니다. 20초 동안 모든 박이 강박이 되고, 박(0.75초)마다 지도 위의 적 모두가 22 피해를 받습니다(장갑 무시, 보스 70%). 그동안 쓰러진 적은 음표가 되어 곁(180)의 내 병력에게 보호막 10을 줍니다(병력마다 60까지).',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'requiem', duration: 20, damage: 22, bossMul: 0.7, noteRadius: 180, noteShield: 10, shieldCap: 60 },
    fx: { shake: 0.25, flash: true, particles: 'energy', color: WAVE },
  },
  mechanic: {
    type: 'tempo',
    name: '악장 바꾸기',
    description: '전투 내내 박자가 흐릅니다. 한 박은 0.75초, 네 박이 한 마디(3초)이고, 마디의 첫 박이 강박입니다. 강박마다 내 병력 모두의 다음 공격이 35% 강해집니다(누를 것 없음). 토니카의 병력은 강박에 공격 모양이 바뀝니다. 12초마다 악장을 바꿀 수 있습니다: 알레그로는 공격 속도가 20% 빨라지고 받는 피해가 10% 늘어납니다. 아다지오는 받는 피해가 20%, 이동 속도가 15% 줄고 초당 최대 체력의 0.6%를 회복합니다. 따로 40초에 차는 포르티시모를 울리면 8박 동안 박마다 토니카 병력 곁(200)의 적이 음파 25 피해를 받습니다(장갑 무시, 적마다 한 번씩).',
    recharge: 12,
    accent: 1.35,
    allegro: { attackSpeed: 0.2, taken: 0.1 },
    adagio: { taken: 0.2, slow: 0.15, regen: 0.006 },
    fortissimo: { charge: 40, beats: 8, radius: 200, damage: 25 },
  },
  passive: {
    id: 'tn_encore',
    name: '앙코르',
    description: '연주는 멈추지 않습니다. 토니카의 병력이 쓰러질 때마다 포르티시모 막대가 5% 찹니다.',
    modifiers: [{ stat: 'tempoEncore', op: 'add', value: 0.05 }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 박자가 하는 일이 바뀐다 (규칙은 engine/tonicaDoc.ts, id 로 갈라 넣는다)
    { id: 'tn_docChorus', name: '자장가 교리', unlockLevel: 6,
      description: '앙코르 대신: 강박이 다음 공격을 세게 하지 않습니다(강박 공격 모양만 남음). 그 대신 강박마다 토니카 병력 곁(190)의 적이 1.5초 동안 이동·공격 속도가 30% 느려지고(보스는 절반), 내 병력은 최대 체력의 2%를 회복합니다.',
      modifiers: [] },
    { id: 'tn_docAccent', name: '점점 빠르게 교리', unlockLevel: 10,
      description: '앙코르 대신: 아다지오를 쓸 수 없습니다(알레그로 고정). 그 대신 강박마다, 한 마디 안에 공격한 토니카 병력이 있으면 한 겹이 쌓입니다(겹마다 내 병력 공격 속도 +4%, 이동 속도 +3%, 5겹까지). 한 마디 동안 아무도 공격하지 않으면 모두 풀립니다.',
      modifiers: [] },
    { id: 'tn_docForte', name: '박수갈채 교리', unlockLevel: 15,
      description: '앙코르 대신: 포르티시모 막대가 시간으로 차지 않습니다. 적을 쓰러뜨릴 때마다 3%(중장갑 6%, 보스 30%) 찹니다. 다 차면 토니카 병력 곁에 적이 있을 때 자동으로 울리고, 8박이 아니라 16박 동안 이어집니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'tn_choir',
      name: '합창 망령',
      description: '무대 뒷줄에서 노래하던 합창단의 메아리. 입을 열어 음파를 쏩니다. 강박에는 음파가 일직선으로 뚫고 나가, 노린 적과 그 뒤의 적까지 3기를 맞힙니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 80, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 160, armor: 0, moveSpeed: 62, attackDamage: 12, attackCooldown: 0.85, attackRange: 210, sightRange: 280 },
      projectile: { style: 'tracer', speed: 560, color: WAVE, trailLength: 14 },
      tempo: { kind: 'wave', pierce: 3, width: 44 },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'tn_string',
      name: '현의 기사',
      description: '첼로 활을 검처럼 쥔 현악 수석의 메아리. 앞줄을 막아서고 활로 앞을 벱니다. 강박에는 활을 크게 그어 앞쪽 반원(반경 80)의 적을 모두 휩씁니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 110, ether: 10 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 520, armor: 2, moveSpeed: 64, attackDamage: 18, attackCooldown: 1, attackRange: 50, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: PALE, cleave: { radius: 50, arc: 40 } },
      tempo: { kind: 'sweep', radius: 80, arc: 90 },
      visual: { hull: 'square', size: 11, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'tn_timpani',
      name: '팀파니 거상',
      description: '커다란 팀파니 둘을 몸에 단 거대한 메아리. 강박에만 북을 내리쳐, 노린 곳 주변(반경 90)의 적 모두에게 60 피해를 줍니다. 그 사이에는 박을 셉니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 210, ether: 45 },
      buildTime: 11,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1100, armor: 4, moveSpeed: 42, attackDamage: 60, attackCooldown: 0.7, attackRange: 230, sightRange: 300 },
      projectile: { style: 'shell', speed: 0, color: NOTE, splashRadius: 90 },
      tempo: { kind: 'drum' },
      visual: { hull: 'diamond', size: 14, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'tn_crescendo',
      name: '크레셴도',
      description: '점점 세게. 지정한 곳(반경 220)에 12초 동안 소리가 차오릅니다. 안에 있는 적은 한 박마다 받는 피해가 3%씩 늘어납니다(최대 45%). 구역을 벗어나도 잠깐 남습니다.',
      cooldown: 30,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 220 },
      effects: [{ kind: 'crescendo', radius: 220, duration: 12, per: 0.03, max: 0.45 }],
      fx: { shake: 0.04, particles: 'energy', color: WAVE },
      glyph: '◁',
    },
    {
      id: 'tn_rest',
      name: '쉼표',
      description: '지휘봉을 멈춥니다. 지정한 곳(반경 240)의 적은 한 마디(3초) 동안 공격하지 못합니다. 보스는 절반(1.5초)만.',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 240 },
      effects: [{ kind: 'hush', radius: 240, seconds: 3, bossMul: 0.5 }],
      fx: { shake: 0.05, particles: 'energy', color: PALE },
      glyph: '∥',
    },
    {
      id: 'tn_round',
      name: '돌림노래',
      description: '같은 노래를 한 박자 늦게 따라 부릅니다. 다음에 쓰는 스킬이 두 마디(6초) 뒤 같은 곳에서 70% 세기로 한 번 더 울립니다(돌림노래 자신은 빼고).',
      cooldown: 45,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'round', delay: 6, power: 0.7 }],
      fx: { shake: 0.03, flash: true, particles: 'energy', color: NOTE },
      glyph: '∞',
    },
  ],
  deputy: {
    passive: {
      id: 'tn_deputyBeat',
      name: '박자 맞추기',
      description: '토니카가 곁에서 박을 셉니다. 모든 병력의 공격 속도가 3% 빨라집니다.',
      modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.03 }],
    },
    skill: {
      id: 'tn_deputyRest',
      name: '쉼표',
      description: '지휘봉을 잠깐 멈춥니다. 지정한 곳(반경 160)의 적은 2초 동안 공격하지 못합니다. 보스는 절반만.',
      cooldown: 34,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'hush', radius: 160, seconds: 2, bossMul: 0.5 }],
      fx: { shake: 0.04, particles: 'energy', color: PALE },
      glyph: '∥',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_tnRosin',
      name: '송진 바른 활',
      description: '토니카의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (토니카 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '♪',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'tn_choir' }, { type: 'unlockUnit', unitId: 'tn_string' }, { type: 'unlockSkill', skillId: 'tn_crescendo' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['tn_choir'] } }, label: '합창 망령 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'tn_timpani' }, { type: 'unlockSkill', skillId: 'tn_rest' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'tn_round' },
      { type: 'skillTweak', skillId: 'tn_crescendo', cooldownMul: 0.85, label: '크레셴도 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['tn_string'] } }, label: '현의 기사 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['tn_choir'] } }, label: '합창 망령 사거리 +8%' },
      { type: 'skillTweak', skillId: 'tn_rest', cooldownMul: 0.8, label: '쉼표 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['tn_timpani'] } }, label: '팀파니 거상 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '토니카의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'tn_round', cooldownMul: 0.8, label: '돌림노래 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['tn_choir'] } }, label: '합창 망령 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '토니카의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 토니카의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'tn_crescendo', cooldownMul: 0.75, label: '[극의] 크레셴도 재사용 -25%' },
    ] },
  ],
};

export default commander;
