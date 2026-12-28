import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 이르마 — 폭풍 기원의 둘째 사령관 (5.191). 칭호 「벼락 관측사」. 영웅형이 아닌 일반형.
 * 정체성: 타마르의 배에서 사십 년 동안 벼락이 떨어진 자리와 시각을 적어 온 노학자. 꼼꼼하고 말수가 적다. 짧은 합니다체에 숫자와 기록을 섞어 말한다.
 *   "여덟, 아홉, 열. … 지금입니다."
 *  - 고유 장치 「피뢰침」: 땅에 세우면 둘레의 번개를 모으고, 가득 차면 가까운 적 무리에 큰 벼락이 떨어진다. (규칙은 engine/rod.ts)
 *  - 패시브 「벼락 기록」: 벼락에 맞은 적은 받는 피해가 늘어난다.
 *  - 궁극기 「하늘이 고른 자리」: 가장 튼튼한 적들에게 벼락이 잇달아 떨어진다.
 * 병력은 관측대: 구리 방패병 · 전기 총수 · 벼락포.
 */
const IDS = ['ir_warder', 'ir_gunner', 'ir_cannon'];
const MINE: UnitFilter = { unitIds: IDS };
const VOLT = '#8fd8ff';

const commander: CommanderDef = {
  id: 'irma',
  name: '이르마',
  title: '벼락 관측사',
  origin: '폭풍',
  description: '“여덟, 아홉, 열. … 지금입니다.” 사십 년 동안 벼락이 떨어진 자리를 모두 적어 온 노학자. 땅에 세운 피뢰침이 병력의 번개를 모았다가, 가득 차면 적 무리에 큰 벼락을 떨어뜨립니다.',
  themeColor: '#7aa7c9',
  order: 65,
  startingSquad: [{ unitId: 'ir_warder', count: 3 }, { unitId: 'ir_gunner', count: 2 }],
  ultimate: {
    name: '하늘이 고른 자리',
    description: '하늘이 어두워지고, 전장에서 가장 튼튼한 적들에게 0.3초마다 하나씩 벼락 16개가 떨어집니다. 하나마다 주변(70)에 210 피해를 주고 0.6초 동안 기절시킵니다(보스는 느려지기만 합니다). 방금 맞은 적은 잠시 건너뛰지만, 적이 하나뿐이면 모두 그 적에게 떨어집니다. 벼락은 가까운 피뢰침에도 번개를 채웁니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'skyPick', count: 16, every: 0.3, damage: 210, blast: 70, stun: 0.6 },
    fx: { shake: 0.1, flash: false, particles: 'sparks', color: VOLT },
  },
  mechanic: {
    type: 'boltRod',
    name: '피뢰침',
    description: '16초마다 하나씩, 내 병력이나 거점에서 560 안의 땅에 세웁니다. 둘까지 세울 수 있고, 더 세우면 가장 오래된 것이 걷힙니다. 피뢰침은 주변(300)에서 아군의 번개가 적에게 옮겨붙을 때마다 하나씩 모읍니다. 12개가 모이면 420 안에서 적이 가장 많이 뭉친 곳에 벼락이 떨어져 주변(95)에 300 피해를 주고 1초 동안 기절시킵니다.',
    recharge: 16, maxDistance: 560, max: 2, gather: 300, full: 12, reach: 420, damage: 300, blast: 95, stun: 1,
  },
  passive: {
    id: 'ir_log',
    name: '벼락 기록',
    description: '이르마의 벼락(피뢰침, 벼락 예고, 궁극기)에 맞은 적은 6초 동안 받는 피해가 12% 늘어납니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 피뢰침의 규칙이 바뀐다 (규칙은 engine/rod.ts, id 로 갈라 넣는다)
    { id: 'ir_docFence', name: '이어진 기둥 교리', unlockLevel: 6,
      description: '벼락 기록 대신: 두 피뢰침이 620 안에 서 있으면 그 사이에 번개 줄이 흐릅니다. 줄에 닿은 적은 초당 40 피해를 받고 25% 느려집니다.',
      modifiers: [] },
    { id: 'ir_docFork', name: '갈라진 벼락 교리', unlockLevel: 10,
      description: '벼락 기록 대신: 피뢰침의 벼락이 셋으로 갈라져 서로 다른 적 무리에 떨어집니다. 하나의 피해는 절반입니다.',
      modifiers: [] },
    { id: 'ir_docCarry', name: '등에 멘 피뢰침 교리', unlockLevel: 15,
      description: '벼락 기록 대신: 피뢰침을 땅에 세우지 않고, 누른 곳 가까이(200)의 앞줄 병력 가운데 가장 튼튼한 병력이 등에 멥니다. 피뢰침이 그 병력을 따라다니고, 멘 병력은 받는 피해가 15% 줄어듭니다. 병력이 쓰러지면 그 자리에 섭니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'ir_warder',
      name: '구리 방패병',
      description: '커다란 구리 방패로 앞을 막는 병사. 튼튼하고, 방패로 앞의 적을 밀쳐 때립니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 4.8,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 560, armor: 4, moveSpeed: 62, attackDamage: 22, attackCooldown: 1.05, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: VOLT, cleave: { radius: 40, arc: 70 } },
      visual: { hull: 'square', size: 10, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'ir_gunner',
      name: '전기 총수',
      description: '구리 줄을 감은 긴 총으로 번개 줄기를 쏩니다. 사거리 235, 쏘자마자 맞습니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 95, ether: 5 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 225, armor: 0, moveSpeed: 64, attackDamage: 24, attackCooldown: 1, attackRange: 235, sightRange: 310 },
      projectile: { style: 'beam', speed: 0, color: VOLT },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'ir_cannon',
      name: '벼락포',
      description: '바퀴 달린 구리 대포. 전기를 뭉친 구슬을 쏘아 떨어진 곳 주변(62)을 함께 칩니다. 사거리 300. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['vehicle', 'heavy', 'armored'],
      cost: { alloy: 230, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 820, armor: 4, moveSpeed: 52, attackDamage: 78, attackCooldown: 2.1, attackRange: 300, sightRange: 350 },
      projectile: { style: 'shell', speed: 520, color: VOLT, splashRadius: 62 },
      visual: { hull: 'square', size: 15, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'ir_bolt',
      name: '벼락 예고',
      description: '지정한 곳(반경 100)에 표시가 생기고, 1초 뒤 큰 벼락이 떨어져 190 피해를 주고 1초 동안 기절시킵니다(보스와 시설은 느려지기만 합니다). 가까운 피뢰침에 번개를 2개 채웁니다.',
      cooldown: 17,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'boltCall', radius: 100, damage: 190, delay: 1, stun: 1 }],
      fx: { shake: 0.02, particles: 'sparks', color: VOLT },
      glyph: '⚡',
    },
    {
      id: 'ir_ward',
      name: '전기 방벽',
      description: '지정한 곳(반경 170)의 아군이 8초 동안 받는 피해가 20% 줄어듭니다. 그동안 이들에게 가까이(65) 붙은 적은 초당 26 피해를 받고 20% 느려집니다.',
      cooldown: 23,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'boltWard', radius: 170, duration: 8, guard: 0.2, dps: 26, reach: 65 }],
      fx: { shake: 0, particles: 'sparks', color: '#ffd9a0' },
      glyph: '🛡',
    },
    {
      id: 'ir_burst',
      name: '방전',
      description: '세워 둔 피뢰침이 모은 번개를 한꺼번에 터뜨립니다. 피뢰침마다 주변(190)의 적에게 80 피해를 주고, 모은 번개 하나마다 피해가 20 늘어납니다. 맞은 적은 0.8초 동안 기절합니다. 쓰고 나면 피뢰침은 다시 처음부터 모읍니다.',
      cooldown: 24,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'rodBurst', radius: 190, base: 80, per: 20, stun: 0.8 }],
      fx: { shake: 0.05, particles: 'sparks', color: VOLT },
      glyph: '✴',
    },
  ],
  deputy: {
    passive: {
      id: 'ir_deputyNotes',
      name: '사십 년의 기록',
      description: '이르마가 적이 모일 자리를 미리 일러 줍니다. 모든 병력의 공격력이 5%, 사거리가 3% 늘어납니다.',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }, { stat: 'attackRange', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'ir_deputyBolt',
      name: '벼락 예고',
      description: '지정한 곳(반경 95)에 표시가 생기고, 1초 뒤 큰 벼락이 떨어져 160 피해를 주고 0.8초 동안 기절시킵니다(보스와 시설은 느려지기만 합니다).',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 95 },
      effects: [{ kind: 'boltCall', radius: 95, damage: 160, delay: 1, stun: 0.8 }],
      fx: { shake: 0.02, particles: 'sparks', color: VOLT },
      glyph: '⚡',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_irJar',
      name: '큰 전기병',
      description: '이르마의 병력 공격력이 랭크마다 5%, 옮겨붙는 번개의 피해가 10%p 늘어납니다. (이르마 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }, { stat: 'static', op: 'add', value: 0.1, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ir_gunner' }, { type: 'unlockUnit', unitId: 'ir_warder' }, { type: 'unlockSkill', skillId: 'ir_bolt' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ir_warder'] } }, label: '구리 방패병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ir_cannon' }, { type: 'unlockSkill', skillId: 'ir_ward' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ir_burst' },
      { type: 'skillTweak', skillId: 'ir_bolt', cooldownMul: 0.85, label: '벼락 예고 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['ir_gunner'] } }, label: '전기 총수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['ir_cannon'] } }, label: '벼락포 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'ir_ward', cooldownMul: 0.8, label: '전기 방벽 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ir_cannon'] } }, label: '벼락포 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '이르마의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ir_burst', cooldownMul: 0.8, label: '방전 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['ir_gunner'] } }, label: '전기 총수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '이르마의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 이르마의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'ir_ward', cooldownMul: 0.75, label: '[극의] 전기 방벽 재사용 -25%' },
    ] },
  ],
};

export default commander;
