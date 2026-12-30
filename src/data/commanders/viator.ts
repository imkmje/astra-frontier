import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 비아토르 — 천인 기원 (5.108). 칭호 「순례 인도자」. 영웅형이 아닌 일반형.
 * 정체성: 하늘 성소를 떠나 땅 위를 걷기로 한 천인. 떠다니지 않고 발로 걷는다. 서두르지 않는 다정한 존댓말.
 *   "멀지 않습니다. 멀더라도, 같이 가면 멀지 않습니다."
 *  - 고유 장치 「순례길」: 지도를 한 번 누르면 이정표가 서고 가까운 무리가 줄지어 걸어간다. 걸을수록 강해진다. (규칙은 engine/pilgrim.ts)
 *  - 패시브 「뒤처진 이를 먼저」: 순례 중에 다친 병력은 걸으면서 낫는다.
 *  - 궁극기 「끝없는 행렬」: 앞서 걸어간 이들의 행렬이 전장을 가로지른다.
 * 병력은 길 위의 사람들: 길동무 · 방울지기 · 걷는 사당.
 */
const IDS = ['wa_companion', 'wa_bellman', 'wa_shrine'];
const MINE: UnitFilter = { unitIds: IDS };
const LAMP = '#ffd88a';

const commander: CommanderDef = {
  id: 'viator',
  name: '비아토르',
  title: '순례 인도자',
  origin: '천인',
  description: '“멀지 않습니다. 멀더라도, 같이 가면 멀지 않습니다.” 하늘을 나는 대신 땅을 걷기로 한 천인. 지도를 한 번 누르면 이정표가 서고 무리가 줄지어 걸어갑니다. 비아토르의 병력은 걸을수록 강해지고, 오래 멈춰 서면 힘이 빠집니다.',
  themeColor: '#d98a5c',
  order: 58,
  startingSquad: [{ unitId: 'wa_companion', count: 3 }, { unitId: 'wa_bellman', count: 2 }],
  ultimate: {
    name: '끝없는 행렬',
    description: '앞서 걸어간 순례자들의 행렬이 누른 곳을 지나 길이 900, 폭 190의 길을 10초 동안 걷습니다. 길 위의 적은 1초마다 75 피해를 받고 이동 속도가 55% 느려집니다(보스는 피해 70%, 감속 20%). 길 위의 아군은 1초마다 최대 체력의 4%를 회복하고, 비아토르의 병력은 0.5초마다 한 걸음씩 쌓습니다.',
    targeting: { type: 'point', previewRadius: 200, fixed: true },
    effects: [],
    special: { kind: 'endlessParade', length: 900, duration: 10, dps: 75, heal: 0.04 },
    fx: { shake: 0.1, flash: false, particles: 'sparks', color: LAMP },
  },
  mechanic: {
    type: 'pilgrimage',
    name: '순례길',
    description: '이정표는 14초마다 1개씩 충전되며, 최대 2개까지 쌓입니다. 버튼을 누른 뒤 지도를 누르면(내 병력에게서 130에서 900 사이) 그곳에 이정표를 세우고, 가장 가까운 병력과 그 주변(200)의 무리가 싸우지 않고 줄지어 걸어갑니다. 걷는 동안 이동 속도가 60% 빠르고 받는 피해가 30% 줄어듭니다. 닿으면 체력 15%를 회복하고 「걸음」이 가득 찹니다. 「걸음」은 평소에 걸을 때도 120마다 1개씩, 최대 8개까지 쌓입니다. 1개마다 공격력이 3% 오르고 받는 피해가 1.2% 줄어듭니다. 9초 넘게 멈춰 있으면 1개씩 사라집니다.',
    recharge: 14, maxCharges: 2, maxDistance: 900, gather: 200, speed: 0.6, guard: 0.3, arrive: 70, heal: 0.15, stay: 14, step: 120, maxSteps: 8, stepAttack: 0.03, stepGuard: 0.012,
  },
  passive: {
    id: 'wa_weary',
    name: '뒤처진 이를 먼저',
    description: '순례길을 걷는 동안 체력이 절반 아래인 병력은 1초마다 최대 체력의 4%를 회복합니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 걷는 규칙이 바뀐다 (규칙은 engine/pilgrim.ts, id 로 갈라 넣는다)
    { id: 'wa_docBarefoot', name: '맨발 교리', unlockLevel: 6,
      description: '뒤처진 이를 먼저 대신: 「걸음」이 8개가 아니라 13개까지 쌓입니다. 순례길을 끝까지 걸으면 13개가 모두 찹니다.',
      modifiers: [] },
    { id: 'wa_docReturn', name: '돌아오는 길 교리', unlockLevel: 10,
      description: '뒤처진 이를 먼저 대신: 무리가 닿은 이정표는 620 안에서 체력이 30% 아래로 떨어진 병력을 곁으로 데려옵니다(이정표마다 4기까지). 돌아온 병력은 체력 25%를 회복하고, 3초 동안 받는 피해가 절반이 됩니다.',
      modifiers: [] },
    { id: 'wa_docSong', name: '길 위의 노래 교리', unlockLevel: 15,
      description: '뒤처진 이를 먼저 대신: 순례하는 무리가 노래합니다. 걷는 병력 주변(110)의 적은 1초마다 32 피해를 받고 이동 속도가 30% 느려집니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'wa_companion',
      name: '길동무',
      description: '봇짐을 진 순례자. 긴 지팡이를 휘둘러 앞의 적을 함께 후려칩니다. 발이 빠릅니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 85, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 340, armor: 3, moveSpeed: 68, attackDamage: 16, attackCooldown: 0.9, attackRange: 44, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: LAMP, cleave: { radius: 46, arc: 80 } },
      visual: { hull: 'circle', size: 9, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'wa_bellman',
      name: '방울지기',
      description: '고리 지팡이의 방울을 흔들어 빛을 날립니다. 멀리서(230) 싸웁니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 95, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 175, armor: 0, moveSpeed: 65, attackDamage: 20, attackCooldown: 0.95, attackRange: 230, sightRange: 300 },
      projectile: { style: 'tracer', speed: 700, color: LAMP, trailLength: 14 },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'wa_shrine',
      name: '걷는 사당',
      description: '네 다리로 걷는 작은 사당. 등불을 쏘아 주변(48)을 함께 치고, 곁(150)의 아군을 1초마다 최대 체력의 1%씩 회복시킵니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 215, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1050, armor: 5, moveSpeed: 52, attackDamage: 50, attackCooldown: 1.6, attackRange: 250, sightRange: 320 },
      projectile: { style: 'shell', speed: 460, color: LAMP, splashRadius: 48 },
      shrineAura: { radius: 150, heal: 0.01 },
      visual: { hull: 'square', size: 14, locomotion: 'legs' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'wa_staff',
      name: '지팡이 내리치기',
      description: '커다란 순례 지팡이가 지정한 곳(반경 115)에 내리꽂힙니다. 130 피해를 주고 1.2초 동안 멈추게 합니다(보스는 멈추지 않습니다).',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 115 },
      effects: [{ kind: 'staffFall', radius: 115, damage: 130, stun: 1.2 }],
      fx: { shake: 0.1, particles: 'debris', color: LAMP },
      glyph: '†',
    },
    {
      id: 'wa_spring',
      name: '샘물',
      description: '지정한 곳(반경 150)에 7초 동안 샘이 솟습니다. 샘가의 아군은 1초마다 최대 체력의 3%를 회복하고 받는 피해가 12% 줄어듭니다.',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'spring', radius: 150, duration: 7, heal: 0.03, guard: 0.12 }],
      fx: { shake: 0, particles: 'sparks', color: '#9fd8e8' },
      glyph: '♒',
    },
    {
      id: 'wa_light',
      name: '앞장서는 빛',
      description: '지정한 곳(반경 190)의 아군이 7초 동안 이동 속도가 30%, 공격 속도가 15% 빨라집니다. 비아토르의 병력은 「걸음」도 3개 얻습니다.',
      cooldown: 22,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 190 },
      effects: [{ kind: 'leadLight', radius: 190, speed: 0.3, haste: 0.15, steps: 3, duration: 7 }],
      fx: { shake: 0, particles: 'sparks', color: LAMP },
      glyph: '☀',
    },
  ],
  deputy: {
    passive: {
      id: 'wa_deputyFeet',
      name: '길 위의 요령',
      description: '비아토르가 덜 지치는 걸음을 가르칩니다. 모든 병력의 이동 속도가 6%, 최대 체력이 4% 오릅니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'maxHp', op: 'mul', value: 0.04 }],
    },
    skill: {
      id: 'wa_deputySpring',
      name: '샘물',
      description: '지정한 곳(반경 140)에 6초 동안 샘이 솟습니다. 샘가의 아군은 1초마다 최대 체력의 2.5%를 회복하고 받는 피해가 10% 줄어듭니다.',
      cooldown: 34,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 140 },
      effects: [{ kind: 'spring', radius: 140, duration: 6, heal: 0.025, guard: 0.1 }],
      fx: { shake: 0, particles: 'sparks', color: '#9fd8e8' },
      glyph: '♒',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_waSandals',
      name: '질긴 짚신',
      description: '비아토르의 병력 이동 속도가 단계마다 5%, 최대 체력이 5% 늘어납니다. (비아토르 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'moveSpeed', op: 'mul', value: 0.05, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'wa_bellman' }, { type: 'unlockUnit', unitId: 'wa_companion' }, { type: 'unlockSkill', skillId: 'wa_staff' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['wa_companion'] } }, label: '길동무 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'wa_shrine' }, { type: 'unlockSkill', skillId: 'wa_spring' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'wa_light' },
      { type: 'skillTweak', skillId: 'wa_staff', cooldownMul: 0.85, label: '지팡이 내리치기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['wa_bellman'] } }, label: '방울지기 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['wa_shrine'] } }, label: '걷는 사당 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'wa_spring', cooldownMul: 0.8, label: '샘물 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['wa_shrine'] } }, label: '걷는 사당 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '비아토르의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'wa_light', cooldownMul: 0.8, label: '앞장서는 빛 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['wa_bellman'] } }, label: '방울지기 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '비아토르의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 비아토르의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'wa_spring', cooldownMul: 0.75, label: '[극의] 샘물 재사용 -25%' },
    ] },
  ],
};

export default commander;
