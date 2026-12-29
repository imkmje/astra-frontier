import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 메리디아 — 항성 기원 여섯 번째 사령관 (5.105). 칭호 「해시계지기」. 영웅형이 아닌 일반형.
 * 정체성: 태양족의 시각을 재던 집안의 마지막 사람. 이 행성에서 한 번도 맞은 적 없는 옛 해시계를 물려받았다. 서두르지 않는다.
 *   또박또박 끊어 말하는 하오체. "정오로군. 그림자는 숨을 곳이 없소."
 *  - 고유 장치 「해시계」: 땅에 세우면 바늘 같은 볕이 시계 방향으로 돈다. 누르면 그쪽에 멈춘다. (규칙은 engine/sundial.ts)
 *  - 패시브 「정각의 종」: 한 바퀴를 돌 때마다 종이 울려 아군이 낫고 적이 다친다.
 *  - 궁극기 「열두 번의 정오」: 큰 해시계판이 열두 시를 차례로 친다.
 * 병력은 '재는 도구'로 된 태양족: 볕막이 · 볕살 사수 · 떠도는 해바늘.
 */
const IDS = ['md_ward', 'md_archer', 'md_needle'];
const MINE: UnitFilter = { unitIds: IDS };
const SUN = '#ffd27a';

const commander: CommanderDef = {
  id: 'meridia',
  name: '메리디아',
  title: '해시계지기',
  origin: '항성',
  description: '“정오로군. 그림자는 숨을 곳이 없소.” 태양족의 시각을 재던 이. 땅에 해시계를 세우면 볕 한 줄기가 시곗바늘처럼 돌며 적을 태우고, 볕에 든 아군은 손이 빨라집니다. 기다리면 볕이 차례로 찾아오고, 급하면 바늘을 붙잡아 한곳에 정오를 세울 수 있습니다.',
  themeColor: SUN,
  order: 55,
  startingSquad: [{ unitId: 'md_ward', count: 3 }, { unitId: 'md_archer', count: 2 }],
  ultimate: {
    name: '열두 번의 정오',
    description: '누른 곳 주변(360)에 커다란 해시계판이 펼쳐집니다. 열두 시 방향부터 시계 방향으로 0.6초마다 한 시각씩 볕이 내리쳐, 그 방향의 적에게 160 피해를 줍니다. 이웃한 시각이 겹쳐서 적마다 두 번쯤 맞습니다. 열두 번이 끝나면 판 전체가 260 피해로 터집니다. 판 안의 아군은 공격 속도가 25% 빨라집니다. 보스는 피해를 절반만 받습니다.',
    targeting: { type: 'point', previewRadius: 360 },
    effects: [],
    special: { kind: 'twelveNoons', every: 0.6, reach: 360, damage: 160, last: 260, bossMul: 0.5 },
    fx: { shake: 0.12, flash: false, particles: 'sparks', color: SUN },
  },
  mechanic: {
    type: 'sundial',
    name: '해시계',
    description: '볕은 14초마다 1개씩 충전되며, 최대 2개까지 쌓입니다. 버튼을 누른 뒤 내 병력 곁(420 안)을 누르면 해시계를 세웁니다. 해시계에서는 볕 한 줄기가 12초에 한 바퀴씩 돌며, 볕에 든 적을 초당 60 피해로 태우고(보스는 60%), 볕에 든 아군의 공격 속도를 25% 높입니다. 해시계 안(반경 230)을 누르면 볕이 그쪽에 5초 동안 멈추고 1.5배로 강해집니다. 해시계 밖을 누르면 그 자리로 옮겨 세웁니다.',
    recharge: 14, maxCharges: 2, maxDistance: 420, reach: 230, half: 0.44, turn: 12, burn: 60, noon: 5,
  },
  passive: {
    id: 'md_hourBell',
    name: '정각의 종',
    description: '볕이 한 바퀴를 다 돌면 종이 울립니다. 해시계 안의 아군은 최대 체력의 6%를 회복하고, 적은 80 피해를 입습니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 볕의 규칙이 바뀐다 (규칙은 engine/sundial.ts, id 로 갈라 넣는다)
    { id: 'md_docTwin', name: '두 바늘 교리', unlockLevel: 6,
      description: '정각의 종 대신: 볕이 두 줄기가 되어 서로 반대쪽을 비춥니다. 줄기 하나의 세기는 75%입니다. 에워싸였을 때 앞뒤를 함께 태웁니다.',
      modifiers: [] },
    { id: 'md_docShade', name: '그늘 교리', unlockLevel: 10,
      description: '정각의 종 대신: 볕의 반대쪽에 넓은 그늘이 생깁니다. 그늘에 든 아군은 받는 피해가 25% 줄고, 그늘에 든 적은 30% 느려집니다. 볕을 앞에 멈추면 뒤쪽 병력이 안전해집니다.',
      modifiers: [] },
    { id: 'md_docStill', name: '멈춘 해 교리', unlockLevel: 15,
      description: '정각의 종 대신: 볕이 돌지 않고 마지막으로 비춘 쪽에 머뭅니다. 한곳을 오래 비출수록 초당 6%씩, 최대 60%까지 강해집니다. 바늘을 다른 쪽으로 돌리면 처음부터 다시 달아오릅니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'md_ward',
      name: '볕막이',
      description: '돌로 깎은 해시계판을 방패로 앞세운 병사. 놋쇠 곤봉으로 가까운 적을 내려칩니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 85, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 365, armor: 3, moveSpeed: 60, attackDamage: 19, attackCooldown: 1, attackRange: 42, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: SUN, cleave: { radius: 42, arc: 60 } },
      visual: { hull: 'circle', size: 9, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'md_archer',
      name: '볕살 사수',
      description: '커다란 볼록 유리로 볕을 모아 쏘는 병사. 멀리서(235) 쏘고, 볕에 든 적에게는 피해가 30% 늘어납니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 95, ether: 12 },
      buildTime: 5.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 185, armor: 0, moveSpeed: 60, attackDamage: 26, attackCooldown: 1.2, attackRange: 235, sightRange: 300 },
      projectile: { style: 'tracer', armorPierce: 2, speed: 900, color: SUN, trailLength: 26 },
      sunBonus: 0.3,
      visual: { hull: 'triangle', size: 8, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'md_needle',
      name: '떠도는 해바늘',
      description: '눈금 고리를 두른 흰 돌기둥. 꼭대기의 해에서 볕덩이를 쏟아 내고, 주변(95)을 늘 비추어 적을 초당 14 피해로 태웁니다. 이 범위도 볕으로 칩니다. 동시에 4기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 210, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 4,
      stats: { maxHp: 1135, armor: 4, moveSpeed: 48, attackDamage: 50, attackCooldown: 1.7, attackRange: 160, sightRange: 280 },
      projectile: { style: 'shell', speed: 460, color: SUN, splashRadius: 50 },
      sunGlow: { radius: 95, dps: 14 },
      visual: { hull: 'diamond', size: 14, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'md_flare',
      name: '한낮',
      description: '지정한 곳(반경 120)의 적에게 120 피해를 줍니다. 그 순간 볕에 든 적은 1.6배의 피해를 받습니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'noonFlare', radius: 120, damage: 120, inLight: 1.6 }],
      fx: { shake: 0.05, particles: 'sparks', color: SUN },
      glyph: '☀',
    },
    {
      id: 'md_wind',
      name: '태엽 감기',
      description: '7초 동안 볕이 세 배 빠르게 돕니다. 멈춰 있던 볕도 다시 돕니다. 멈춘 해 교리에서는 대신 볕이 곧바로 가장 강해집니다. 해시계가 없으면 쓸 수 없습니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'windDial', mul: 3, duration: 7 }],
      fx: { shake: 0.02, particles: 'sparks', color: SUN },
      glyph: '↻',
    },
    {
      id: 'md_awning',
      name: '차양',
      description: '지정한 곳(반경 170)의 아군이 최대 체력의 12%를 회복하고, 6초 동안 받는 피해가 20% 줄어듭니다.',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'awning', radius: 170, heal: 0.12, guard: 0.2, duration: 6 }],
      fx: { shake: 0, particles: 'sparks', color: SUN },
      glyph: '⛱',
    },
  ],
  deputy: {
    passive: {
      id: 'md_deputyPunctual',
      name: '정확한 시각',
      description: '메리디아가 교대 시각을 칼같이 맞춥니다. 모든 병력의 공격 속도가 5% 빨라지고 사거리가 3% 늘어납니다.',
      modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.05 }, { stat: 'attackRange', op: 'mul', value: 0.03 }],
    },
    skill: {
      id: 'md_deputyFlare',
      name: '한낮',
      description: '지정한 곳(반경 110)의 적에게 130 피해를 줍니다. 그 순간 볕에 든 적은 1.6배의 피해를 받습니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'noonFlare', radius: 110, damage: 130, inLight: 1.6 }],
      fx: { shake: 0.05, particles: 'sparks', color: SUN },
      glyph: '☀',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_mdBrass',
      name: '새로 새긴 눈금',
      description: '메리디아의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (메리디아 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '☀',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'md_ward' }, { type: 'unlockUnit', unitId: 'md_archer' }, { type: 'unlockSkill', skillId: 'md_flare' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['md_ward'] } }, label: '볕막이 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'md_needle' }, { type: 'unlockSkill', skillId: 'md_wind' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'md_awning' },
      { type: 'skillTweak', skillId: 'md_flare', cooldownMul: 0.85, label: '한낮 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['md_archer'] } }, label: '볕살 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['md_needle'] } }, label: '떠도는 해바늘 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'md_wind', cooldownMul: 0.8, label: '태엽 감기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['md_needle'] } }, label: '떠도는 해바늘 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '메리디아의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'md_awning', cooldownMul: 0.8, label: '차양 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['md_archer'] } }, label: '볕살 사수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '메리디아의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 메리디아의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'md_flare', cooldownMul: 0.75, label: '[극의] 한낮 재사용 -25%' },
    ] },
  ],
};

export default commander;
