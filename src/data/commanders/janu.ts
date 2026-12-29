import type { CommanderDef, UnitDef, UnitFilter } from '../../engine/types';

/**
 * 야누 — 위상 기원 다섯째 사령관 (5.34). 칭호 「평행 분대장」. 영웅형이 아닌 일반형.
 * 정체성: 두 세계에 한 발씩 걸친 지휘관. 사람이 아니다: 별빛 허공으로 된 몸에 청록 빛이 흐르고, 얼굴에는 눈도 입도 없다.
 *   두 몸이 반쯤 겹쳐 어긋나 서 있다. 말끝마다 "저쪽의 나는 지금…" 하고 다른 층의 자신을 살핀다. 이름은 두 얼굴의 신 야누스에서.
 *  - 고유 장치 「층 바꾸기」: 야누의 병력은 하나를 뽑으면 한 쌍이다. 앞에 선 몸(빛의 층, 근접·방어)과 숨은 몸(그늘의 층, 원거리).
 *    숨은 몸은 전장에 나오지 않고 체력만 들고 있다(맞지 않고 초당 최대 체력 3% 회복).
 *    충전(20초, 전투 시작 10초 뒤 첫 사용)이 차면 버튼을 눌러 내 병력 모두가 그 자리에서 쌍둥이와 바뀐다.
 *    바꾸는 순간 병력마다 둘레(80)의 적에게 위상 파열 20 피해(같은 적은 세 번까지).
 *    한쪽 몸이 쓰러지면 남은 몸이 그 자리에 나와 계속 싸운다. 둘 다 쓰러져야 끝이다.
 *  - 궁극기 「두 세계의 행군」: 20초 동안 숨은 쌍둥이가 진짜 병력으로 함께 나와 싸운다(최대 40기, 맞는다). 내 병력 모두의 공격력이 15% 늘어납니다.
 * 병력(빛 ↔ 그늘): 쌍둥이 창병 ↔ 위상 사수 · 결정 방패병 ↔ 결정 포격수 · 위상 거신 ↔ 그림자 거신.
 */
const LIGHT = ['jn_spear', 'jn_shield', 'jn_titan'];
const SHADE = ['jn_archer', 'jn_gunner', 'jn_umbra'];
const IDS = [...LIGHT, ...SHADE];
const MINE: UnitFilter = { unitIds: IDS };
const CYAN = '#7fe9ff';
const MAGENTA = '#ff6ad5';
const PALE = '#dffbff';

/** 숨은 몸 (그늘의 층). 생산 목록에 나오지 않고, 짝이 층을 바꿀 때만 나온다 */
const TWINS: UnitDef[] = [
  {
    id: 'jn_archer',
    name: '위상 사수',
    description: '쌍둥이 창병의 그늘 쪽 짝. 가는 몸으로 멀리(220)서 자홍 빛살을 쏩니다. 층을 바꾸면 창병과 자리를 맞바꿉니다.',
    side: 'player',
    tags: ['mech', 'light'],
    cost: { alloy: 95, ether: 0 },
    buildTime: 5,
    unlockLevel: 1,
    deployMode: 'factory',
    stats: { maxHp: 260, armor: 0, moveSpeed: 66, attackDamage: 17, attackCooldown: 0.9, attackRange: 220, sightRange: 290 },
    projectile: { style: 'tracer', speed: 820, color: MAGENTA, trailLength: 12 },
    visual: { hull: 'triangle', size: 9, locomotion: 'hover' },
    role: 'back',
    phasePair: { twin: 'jn_spear', layer: 'shade' },
  },
  {
    id: 'jn_gunner',
    name: '결정 포격수',
    description: '결정 방패병의 그늘 쪽 쌍둥이. 긴 결정 포신으로 멀리(260) 쏘고, 맞은 곳 주변(70)이 함께 터집니다.',
    side: 'player',
    tags: ['mech', 'armored'],
    cost: { alloy: 150, ether: 20 },
    buildTime: 8,
    unlockLevel: 1,
    deployMode: 'factory',
    stats: { maxHp: 545, armor: 1, moveSpeed: 50, attackDamage: 38, attackCooldown: 1.6, attackRange: 260, sightRange: 300 },
    projectile: { style: 'shell', speed: 520, color: MAGENTA, trailLength: 14, splashRadius: 70 },
    visual: { hull: 'diamond', size: 11, locomotion: 'hover' },
    role: 'back',
    phasePair: { twin: 'jn_shield', layer: 'shade' },
  },
  {
    id: 'jn_umbra',
    name: '그림자 거신',
    description: '위상 거신의 그늘 쪽 쌍둥이. 직접 치는 힘은 약하지만(사거리 200), 곁(220)의 아군이 초당 최대 체력 1%씩 회복합니다.',
    side: 'player',
    tags: ['mech', 'heavy', 'armored'],
    cost: { alloy: 240, ether: 50 },
    buildTime: 14,
    unlockLevel: 3,
    deployMode: 'factory',
    maxActive: 3,
    stats: { maxHp: 1160, armor: 3, moveSpeed: 42, attackDamage: 26, attackCooldown: 1.2, attackRange: 200, sightRange: 280 },
    projectile: { style: 'beam', speed: 0, color: MAGENTA, trailLength: 0 },
    aura: { id: 'jn_umbraAura', radius: 220, modifiers: [{ stat: 'regen', op: 'add', value: 0.01 }], includeSelf: true },
    visual: { hull: 'hexagon', size: 16, locomotion: 'hover' },
    role: 'back',
    phasePair: { twin: 'jn_titan', layer: 'shade' },
  },
];

const commander: CommanderDef = {
  id: 'janu',
  name: '야누',
  title: '평행 분대장',
  origin: '위상',
  description: '“저쪽의 나는 지금 쉬고 있습니다. 곧 바꿔 서지요.” 두 세계에 한 발씩 걸친 위상 지휘관. 별빛 허공으로 된 몸에 눈도 입도 없고, 두 몸이 반쯤 겹쳐 어긋나 서 있습니다. 야누의 병사는 1기를 뽑으면 한 쌍이 함께 나옵니다. 앞에 선 몸이 지치면 숨어 있던 쌍둥이와 자리를 바꿔, 쉬던 몸이 싸우고 싸우던 몸이 쉽니다.',
  themeColor: CYAN,
  order: 45,
  startingSquad: [{ unitId: 'jn_spear', count: 4 }, { unitId: 'jn_shield', count: 1 }],
  ultimate: {
    name: '두 세계의 행군',
    description: '두 층의 몸이 함께 전장에 나옵니다. 20초 동안 숨어 있던 쌍둥이가 진짜 병력으로 함께 나와 싸웁니다(최대 40기, 맞기도 합니다). 그동안 내 병력 모두의 공격력이 15% 늘어납니다. 끝나면 쌍둥이는 그때 체력 그대로 숨은 층으로 돌아갑니다(쓰러진 쪽은 쓰러진 대로).',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'twoWorlds', duration: 20, damage: 0.15, max: 40 },
    fx: { shake: 0.25, flash: true, particles: 'energy', color: CYAN },
  },
  mechanic: {
    type: 'phaseShift',
    name: '층 바꾸기',
    description: '야누의 병력은 1기를 뽑으면 두 몸이 한 쌍으로 나옵니다. 앞에 선 몸(빛의 층: 창병·방패병·거신)과 숨은 몸(그늘의 층: 사수·포격수·그림자 거신). 숨은 몸은 전장에 나오지 않아 맞지 않고, 초당 최대 체력의 3%를 회복합니다. 충전(20초, 전투 시작 10초 뒤 첫 사용)이 차면 버튼을 눌러 내 병력 모두가 그 자리에서 쌍둥이와 교대합니다(같은 자리·같은 방향, 각자 제 체력으로). 바꾸는 순간 병력마다 주변(80)의 적에게 위상 파열 20 피해(같은 적은 세 번까지). 한쪽 몸이 쓰러지면 남은 몸이 그 자리에 나와 계속 싸우고, 둘 다 쓰러져야 끝납니다.',
    recharge: 20,
    firstUse: 10,
    hiddenRegen: 0.03,
    burstRadius: 80,
    burstDamage: 20,
    burstMax: 3,
  },
  passive: {
    id: 'jn_rest',
    name: '교대',
    description: '두 몸이 번갈아 싸우니 지치지 않습니다. 야누 병력의 공격 속도가 6% 빨라집니다.',
    modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.06, filter: MINE }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 쌍둥이가 일하는 방식이 바뀐다 (규칙은 engine/januDoc.ts, id 로 갈라 넣는다)
    { id: 'jn_docBurst', name: '번갈아 서기 교리', unlockLevel: 6,
      description: '교대 대신: 지친 몸이 스스로 숨은 짝과 교대합니다. 앞에 선 몸의 체력이 25% 아래로 떨어지고 숨은 몸이 70% 넘게 남아 있으면, 그 병력만 자동으로 층을 바꿉니다(병력마다 12초에 한 번, 이때는 위상 파열이 일지 않음). 새로 나선 몸은 3초 동안 받는 피해 -15%, 그늘의 몸(원거리)이면 한 걸음(70) 물러납니다. 그 대신 층 바꾸기 버튼 충전이 20초에서 25초로 느려지고, 숨은 몸이 거의 쉬지 못합니다(회복 초당 3% → 1%).',
      modifiers: [] },
    { id: 'jn_docLight', name: '파열 돌격 교리', unlockLevel: 10,
      description: '교대 대신: 층을 바꾸면 빛의 층 몸(창병·방패병·거신)은 곁(200)의 가장 가까운 적 바로 앞으로 뛰어들어 터지고, 그늘의 층 몸은 적에게서 70만큼 물러납니다. 위상 파열의 피해가 20에서 35로 늘고, 충전 시간이 20초에서 14초로 짧아집니다. 그 대신 숨은 몸이 거의 쉬지 못합니다(회복 초당 3% → 1%).',
      modifiers: [] },
    { id: 'jn_docShade', name: '겹친 몸 교리', unlockLevel: 15,
      description: '교대 대신: 숨은 몸이 다른 층에서 함께 싸웁니다. 앞에 선 몸이 겨눈 적을 숨은 몸의 무기로 함께 칩니다(숨은 몸 공격력의 40%). 앞에 선 몸이 받는 피해의 30%는 숨은 몸이 나눠 받습니다. 그 대신 숨은 몸은 쉬지 못하고(회복 없음), 층을 바꿔도 위상 파열이 일지 않습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'jn_spear',
      name: '쌍둥이 창병',
      description: '빛의 층에 선 곧은 창병. 앞줄에서 창으로 찌릅니다. 뽑으면 그늘 쪽 짝인 위상 사수(체력 180, 사거리 220)가 함께 따라옵니다.',
      side: 'player',
      tags: ['mech', 'light'],
      cost: { alloy: 95, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 400, armor: 1, moveSpeed: 66, attackDamage: 18, attackCooldown: 0.85, attackRange: 42, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: CYAN },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'front',
      phasePair: { twin: 'jn_archer', layer: 'light' },
    },
    {
      id: 'jn_shield',
      name: '결정 방패병',
      description: '결정 방패를 앞세운 단단한 병사. 받는 피해가 20% 적습니다. 뽑으면 그늘 쪽 쌍둥이 결정 포격수(사거리 260, 범위 공격)가 함께 따라옵니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 150, ether: 20 },
      buildTime: 8,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 850, armor: 3, moveSpeed: 50, attackDamage: 16, attackCooldown: 1.1, attackRange: 46, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: PALE, cleave: { radius: 40, arc: 50 } },
      visual: { hull: 'hexagon', size: 12, locomotion: 'hover' },
      role: 'front',
      phasePair: { twin: 'jn_gunner', layer: 'light', taken: 0.2 },
    },
    {
      id: 'jn_titan',
      name: '위상 거신',
      description: '빛의 층의 큰 결정 거인. 주변을 넓게 후려칩니다. 동시에 3기까지 둘 수 있습니다. 뽑으면 그늘 쪽 쌍둥이 그림자 거신(곁의 아군 회복)이 함께 따라옵니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 240, ether: 50 },
      buildTime: 14,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1700, armor: 5, moveSpeed: 42, attackDamage: 52, attackCooldown: 1.4, attackRange: 56, sightRange: 270 },
      projectile: { style: 'tracer', speed: 0, color: CYAN, cleave: { radius: 70, arc: 70 } },
      visual: { hull: 'hexagon', size: 16, locomotion: 'hover' },
      role: 'front',
      phasePair: { twin: 'jn_umbra', layer: 'light' },
    },
  ],
  twinUnits: TWINS,
  skills: [
    {
      id: 'jn_partial',
      name: '부분 전환',
      description: '지정한 곳(반경 220) 안의 내 병력만 그 자리에서 쌍둥이와 층을 바꿉니다. 바꿀 때 위상 파열도 터집니다. 고유 장치 충전과는 따로 씁니다.',
      cooldown: 15,
      etherCost: 15,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 220 },
      effects: [{ kind: 'layerSwap', radius: 220 }],
      fx: { shake: 0.05, particles: 'energy', color: CYAN },
      glyph: '⇅',
    },
    {
      id: 'jn_refuge',
      name: '피신',
      description: '지정한 곳(반경 200) 안에서 체력이 40% 아래인 내 병력이 6초 동안 다른 층으로 사라집니다(맞지 않음). 그동안 초당 최대 체력의 5%를 회복하고 같은 자리로 돌아옵니다.',
      cooldown: 30,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'refuge', radius: 200, hpBelow: 0.4, duration: 6, regen: 0.05 }],
      fx: { shake: 0.03, particles: 'energy', color: PALE },
      glyph: '◌',
    },
    {
      id: 'jn_overlap',
      name: '겹침',
      description: '지정한 곳(반경 200) 안 내 병력의 숨은 쌍둥이가 6초 동안 반투명한 그림자로 함께 나와 싸웁니다(최대 12기). 그림자는 맞지 않고, 공격력은 절반입니다.',
      cooldown: 35,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'overlap', radius: 200, duration: 6, max: 12, damageMul: 0.5 }],
      fx: { shake: 0.04, flash: true, particles: 'energy', color: MAGENTA },
      glyph: '⧉',
    },
  ],
  deputy: {
    passive: {
      id: 'jn_deputyStep',
      name: '어긋난 걸음',
      description: '야누가 다른 층에서 길을 봐 줍니다. 모든 병력의 이동 속도가 4% 빨라지고, 초당 1씩 회복되는 보호막 14를 얻습니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.04 }, { stat: 'maxShield', op: 'add', value: 14 }, { stat: 'shieldRegen', op: 'add', value: 1 }],
    },
    skill: {
      id: 'jn_deputyRefuge',
      name: '피신',
      description: '지정한 곳(반경 150) 안에서 체력이 40% 아래인 내 병력이 5초 동안 다른 층으로 사라져(맞지 않음) 초당 최대 체력의 4%를 회복하고 돌아옵니다.',
      cooldown: 35,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'refuge', radius: 150, hpBelow: 0.4, duration: 5, regen: 0.04 }],
      fx: { shake: 0.03, particles: 'energy', color: PALE },
      glyph: '◌',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_jnDrill',
      name: '겹친 훈련',
      description: '야누의 병력(두 층 모두) 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (야누 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '⧉',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'jn_spear' }, { type: 'unlockUnit', unitId: 'jn_shield' }, { type: 'unlockSkill', skillId: 'jn_partial' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['jn_spear', 'jn_archer'] } }, label: '쌍둥이 창병·위상 사수 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'jn_titan' }, { type: 'unlockSkill', skillId: 'jn_refuge' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'jn_overlap' },
      { type: 'skillTweak', skillId: 'jn_partial', cooldownMul: 0.85, label: '부분 전환 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['jn_archer'] } }, label: '위상 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['jn_titan', 'jn_umbra'] } }, label: '위상 거신·그림자 거신 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'jn_refuge', cooldownMul: 0.8, label: '피신 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['jn_shield'] } }, label: '결정 방패병 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '야누의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'jn_overlap', cooldownMul: 0.8, label: '겹침 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['jn_spear', 'jn_archer'] } }, label: '쌍둥이 창병·위상 사수 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '야누의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 야누의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'jn_partial', cooldownMul: 0.75, label: '[극의] 부분 전환 재사용 -25%' },
    ] },
  ],
};

export default commander;
