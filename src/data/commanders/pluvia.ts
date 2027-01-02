import type { CommanderDef, UnitDef, UnitFilter } from '../../engine/types';

/**
 * 플루비아 — 물결족의 첫 사령관, 여럿이 된 하나 (7.0). 영웅형이 아닌 일반형. 이름은 라틴어 fluvius(강)에서.
 * 정체성: 다른 별의 바다에서 온 생명. 빛나는 물로 된 몸을 유리와 도자기 그릇에 나눠 담아 걷는다. 하나이기도 하고 여럿이기도 하다.
 *   "나는… 아니, 오늘은 우리가 좋겠다."
 *  - 고유 장치 「나눠 담기」: 같은 병력 셋을 큰 몸 하나로 합치고, 큰 몸을 다시 셋으로 나눈다. (규칙은 engine/pour.ts)
 *  - 패시브 「가득 찬 그릇」: 합치거나 나눌 때 체력을 회복한다.
 *  - 궁극기 「하나의 바다」: 모두 녹아 거대한 물의 몸 하나가 된다.
 * 고향 바다는 길에 빛을 빼앗겨 얼었다. 소개 글에는 해와 아귀의 비밀을 적지 않는다.
 * 병력: 잔 · 물동이 · 수문.
 */
const IDS = ['pl_cup', 'pl_jar', 'pl_gate', 'pl_cupBig', 'pl_jarBig'];
const MINE: UnitFilter = { unitIds: IDS };
const CUPS: UnitFilter = { unitIds: ['pl_cup', 'pl_cupBig'] };
const JARS: UnitFilter = { unitIds: ['pl_jar', 'pl_jarBig'] };
const PEARL = '#a9d9d2';
const COBALT = '#5b86c9';

/** 합친 몸과 궁극기의 몸. 생산 목록에 나오지 않는다 (큰 몸의 수치는 셋이 담긴 것 기준) */
const BODIES: UnitDef[] = [
  {
    id: 'pl_cupBig',
    name: '큰 잔',
    description: '잔 셋이 하나로 모인 큰 몸. 체력은 셋을 더한 만큼, 공격력은 더한 것의 90%입니다. 물의 팔로 주변(70)의 적을 함께 후려치고, 받는 피해가 10% 줄어듭니다.',
    side: 'player',
    tags: ['heavy'],
    cost: { alloy: 165, ether: 0 },
    buildTime: 12,
    unlockLevel: 1,
    deployMode: 'factory',
    stats: { maxHp: 870, armor: 2, moveSpeed: 56, attackDamage: 46, attackCooldown: 0.8, attackRange: 58, sightRange: 260, damageTaken: 0.9 },
    projectile: { style: 'tracer', speed: 0, color: PEARL, cleave: { radius: 70, arc: 130 } },
    visual: { hull: 'circle', size: 16, locomotion: 'legs' },
    role: 'front',
  },
  {
    id: 'pl_jarBig',
    name: '큰 물동이',
    description: '물동이 셋이 하나로 모인 큰 몸. 체력은 셋을 더한 만큼, 공격력은 더한 것의 90%입니다. 멀리(215) 던진 물덩이가 떨어진 곳 주변(60)을 함께 치고, 받는 피해가 10% 줄어듭니다.',
    side: 'player',
    tags: ['heavy'],
    cost: { alloy: 270, ether: 15 },
    buildTime: 18,
    unlockLevel: 1,
    deployMode: 'factory',
    stats: { maxHp: 960, armor: 1, moveSpeed: 50, attackDamage: 86, attackCooldown: 1.2, attackRange: 215, sightRange: 300, damageTaken: 0.9 },
    projectile: { style: 'shell', speed: 480, color: PEARL, splashRadius: 60 },
    visual: { hull: 'circle', size: 17, locomotion: 'legs' },
    role: 'back',
  },
  {
    id: 'pl_sea',
    name: '하나의 바다',
    description: '병력이 모두 녹아 하나가 된 거대한 물의 몸. 주변(130)의 적을 한꺼번에 휩씁니다.',
    side: 'player',
    tags: ['heavy', 'armored'],
    cost: { alloy: 600, ether: 60 },
    buildTime: 30,
    unlockLevel: 1,
    deployMode: 'factory',
    stats: { maxHp: 1200, armor: 5, moveSpeed: 60, attackDamage: 70, attackCooldown: 1.4, attackRange: 90, sightRange: 340 },
    projectile: { style: 'tracer', speed: 0, color: PEARL, cleave: { radius: 130, arc: 170 } },
    visual: { hull: 'circle', size: 30, locomotion: 'legs' },
    role: 'front',
  },
];

const commander: CommanderDef = {
  id: 'pluvia',
  name: '플루비아',
  title: '여럿이 된 하나',
  origin: '물결',
  description: '“나는… 아니, 오늘은 우리가 좋겠다.” 다른 별의 바다에서 온 생명입니다. 빛나는 물로 된 몸을 유리와 도자기 그릇에 나눠 담아 걷습니다. 흩어져서 여럿으로 싸우다가, 필요하면 하나로 모여 큰 몸이 됩니다.',
  themeColor: PEARL,
  order: 74,
  startingSquad: [{ unitId: 'pl_cup', count: 3 }, { unitId: 'pl_jar', count: 2 }],
  ultimate: {
    name: '하나의 바다',
    description: '지정한 곳(반경 300)의 내 병력이 모두 녹아 15초 동안 거대한 물의 몸 하나가 됩니다. 체력은 모두 더한 것보다 많고, 공격력은 모두 더한 것의 1.2배입니다. 3초마다 주변(170)의 적을 물결로 밀어냅니다. 끝나면 남은 체력을 똑같이 나눠 갖고 돌아옵니다. 먼저 쓰러져도 체력 25%로 돌아옵니다.',
    targeting: { type: 'point', previewRadius: 300 },
    effects: [],
    special: { kind: 'oneSea', sec: 15, radius: 300, attack: 1.2, least: 0.25 },
    fx: { shake: 0.25, flash: false, particles: 'energy', color: PEARL },
  },
  mechanic: {
    type: 'pour',
    name: '나눠 담기',
    description: '버튼을 누른 뒤 잔이나 물동이를 누르면, 주변(220)의 같은 병력 셋이 큰 몸 하나로 합쳐집니다. 큰 몸은 체력이 셋을 더한 만큼이고, 공격력은 더한 것의 90%지만 여러 적을 함께 칩니다. 받는 피해도 10% 줄어듭니다. 큰 몸을 누르면 다시 셋으로 나뉘어 남은 체력을 고르게 갖고, 3초 동안 40% 빨라집니다. 합쳐도 병력 수는 그대로 셉니다. 8초마다 쓸 수 있습니다.',
    recharge: 8, pick: 110,
  },
  passive: {
    id: 'pl_fullVessel',
    name: '가득 찬 그릇',
    description: '[나눠 담기]로 합치거나 나눌 때마다 그 병력이 최대 체력의 15%를 회복합니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 담는 법이 바뀐다 (규칙은 engine/pour.ts, id 로 갈라 넣는다)
    { id: 'pl_docGreat', name: '큰 물 교리', unlockLevel: 6,
      description: '가득 찬 그릇 대신: 같은 병력 다섯을 하나로 합칩니다. 공격력은 다섯을 더한 것의 100%입니다. 다섯이 모이지 않으면 합칠 수 없습니다.',
      modifiers: [] },
    { id: 'pl_docRipple', name: '잔물결 교리', unlockLevel: 10,
      description: '가득 찬 그릇 대신: 큰 몸을 나누면 셋이 아니라 넷이 나옵니다. 넷째는 12초 동안만 싸우고, 다시 합칠 수 없습니다.',
      modifiers: [] },
    { id: 'pl_docSeep', name: '스며듦 교리', unlockLevel: 15,
      description: '가득 찬 그릇 대신: 합치거나 나눌 때마다 물이 튀어 주변(120)의 적에게 90 피해를 줍니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'pl_cup',
      name: '잔',
      description: '깨진 도자기 잔에 담긴 작은 몸. 물의 팔을 뻗어 가까운 적을 빠르게 칩니다. 싸고 빨리 나옵니다. [나눠 담기]로 셋이 모이면 큰 잔이 됩니다.',
      side: 'player',
      tags: ['light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 290, armor: 1, moveSpeed: 64, attackDamage: 17, attackCooldown: 0.8, attackRange: 46, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: PEARL },
      visual: { hull: 'circle', size: 9, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'pl_jar',
      name: '물동이',
      description: '어깨에 인 질그릇에서 물덩이를 떠서 멀리(200) 던집니다. [나눠 담기]로 셋이 모이면 큰 물동이가 됩니다.',
      side: 'player',
      tags: ['light'],
      cost: { alloy: 90, ether: 5 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 320, armor: 0, moveSpeed: 54, attackDamage: 32, attackCooldown: 1.2, attackRange: 200, sightRange: 290 },
      projectile: { style: 'shell', speed: 520, color: PEARL, splashRadius: 24 },
      visual: { hull: 'circle', size: 10, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'pl_gate',
      name: '수문',
      description: '두 도자기 기둥 사이에 물의 벽을 담은 큰 몸. 문을 열어 앞쪽(80)의 적을 물살로 칩니다. 합칠 수 없고, 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 235, ether: 40 },
      buildTime: 12,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1600, armor: 4, moveSpeed: 42, attackDamage: 62, attackCooldown: 1.5, attackRange: 70, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: PEARL, cleave: { radius: 80, arc: 100 } },
      visual: { hull: 'hexagon', size: 18, locomotion: 'legs' },
      role: 'front',
    },
  ],
  twinUnits: BODIES,
  skills: [
    {
      id: 'pl_fall',
      name: '물벼락',
      description: '지정한 곳(반경 120)에 물기둥이 떨어져 적에게 180 피해를 주고 바깥으로 밀어냅니다.',
      cooldown: 16,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'waterFall', radius: 120, damage: 180, push: 60 }],
      fx: { shake: 0.15, particles: 'energy', color: PEARL },
      glyph: '⌇',
    },
    {
      id: 'pl_shoal',
      name: '얕은 여울',
      description: '지정한 곳(반경 160)에 8초 동안 얕은 물이 고입니다. 물에 든 적은 35% 느려지고, 아군은 초당 최대 체력의 1.5%를 회복합니다.',
      cooldown: 22,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'shallows', radius: 160, sec: 8, slow: 0.35, heal: 0.015 }],
      fx: { shake: 0.04, particles: 'energy', color: PEARL },
      glyph: '≈',
    },
    {
      id: 'pl_brim',
      name: '넘치는 잔',
      description: '지정한 곳(반경 200)의 아군에게 물이 차오릅니다. 8초 동안 큰 병력은 최대 체력의 25%만큼 보호막을 얻고, 작은 병력은 공격 속도가 30% 빨라집니다.',
      cooldown: 22,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'brimming', radius: 200, sec: 8, shield: 0.25, speed: 0.3 }],
      fx: { shake: 0.04, particles: 'energy', color: COBALT },
      glyph: '◡',
    },
  ],
  deputy: {
    passive: {
      id: 'pl_deputyShare',
      name: '나누어 마심',
      description: '플루비아가 제 물을 조금씩 나눠 줍니다. 모든 병력이 초당 최대 체력의 0.3%를 회복하고, 최대 체력이 3% 늘어납니다.',
      modifiers: [{ stat: 'regen', op: 'add', value: 0.003 }, { stat: 'maxHp', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'pl_deputyShoal',
      name: '얕은 여울',
      description: '지정한 곳(반경 150)에 6초 동안 얕은 물이 고입니다. 물에 든 적은 30% 느려지고, 아군은 초당 최대 체력의 1.5%를 회복합니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'shallows', radius: 150, sec: 6, slow: 0.3, heal: 0.015 }],
      fx: { shake: 0.04, particles: 'energy', color: PEARL },
      glyph: '≈',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_plGlaze',
      name: '두 번 구운 유약',
      description: '플루비아의 병력 최대 체력이 단계마다 7%, 공격력이 5% 늘어납니다. (플루비아 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.07, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '◍',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'pl_cup' }, { type: 'unlockUnit', unitId: 'pl_jar' }, { type: 'unlockSkill', skillId: 'pl_fall' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: JARS }, label: '물동이 공격력 +6%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'pl_gate' }, { type: 'unlockSkill', skillId: 'pl_shoal' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'pl_brim' },
      { type: 'skillTweak', skillId: 'pl_fall', cooldownMul: 0.85, label: '물벼락 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: CUPS }, label: '잔 최대 체력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: JARS }, label: '물동이 공격력 +8%' },
      { type: 'skillTweak', skillId: 'pl_shoal', cooldownMul: 0.85, label: '얕은 여울 재사용 -15%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['pl_gate'] } }, label: '수문 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '플루비아의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'pl_brim', cooldownMul: 0.8, label: '넘치는 잔 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['pl_gate'] } }, label: '수문 최대 체력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: CUPS }, label: '잔 공격력 +8%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 플루비아의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'pl_fall', cooldownMul: 0.75, label: '[극의] 물벼락 재사용 -25%' },
    ] },
  ],
};

export default commander;
