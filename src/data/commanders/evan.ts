import type { CommanderDef } from '../../engine/types';

/**
 * 에반 — 공생 기원 네 번째 사령관 (5.21). 칭호 「잠식된 소대장」.
 * 정체성: 2장 결정 황무지 첫 정찰 소대의 소대장. 군체 포자 폭풍에 소대를 잃고 혼자 살아 돌아왔다.
 * 몸이 검은 군체 갑각으로 덮여 가고, 머릿속에서 군체가 속삭인다. 소대원들도 감염체가 되었지만 아직 군인의 기억으로 총을 쏜다.
 * 셀린이 "변이해 오래 버티고", 아르케가 "낳아 넓히고", 베스파가 "적의 몸을 빼앗는다"면, 에반은 "적의 몸에 결정을 심어 터뜨린다":
 * 맞힌 적마다 잠식이 쌓이고(최대 10겹), 장치를 누르면 잠식된 적이 한꺼번에 결정으로 터지며 곁으로 번진다.
 */
const IDS = ['ev_rifle', 'ev_flamer', 'ev_charger', 'ev_hulk'];
const EV = { unitIds: IDS };
const BIO = { tagsAny: ['bio' as const] };
const AMBER = '#e0a040';

const commander: CommanderDef = {
  id: 'evan',
  name: '에반',
  title: '잠식된 소대장',
  origin: '공생',
  description: '포자 폭풍에서 홀로 살아 돌아온 정찰 소대장. 몸은 검은 갑각에 덮여 가지만, 감염된 소대원들은 아직 대열을 지키며 총을 쏩니다. 그들의 탄이 박힌 적은 안에서부터 결정으로 굳어 가다가, 에반의 신호 한 번에 한꺼번에 터집니다.',
  themeColor: '#a6d86a',
  order: 38,
  startingSquad: [{ unitId: 'ev_rifle', count: 4 }, { unitId: 'ev_charger', count: 2 }],
  ultimate: {
    name: '포자 폭풍의 기억',
    description: '15초 동안 그날의 포자 폭풍이 전장에 다시 붑니다. 내 병력이 한 대 칠 때마다 잠식이 3겹씩 쌓이고, 잠식된 적이 쓰러지면 그 겹이 곁(140)의 적에게 모두 옮겨 갑니다. 폭풍이 그치면 지도 위 잠식된 적이 모두 결정으로 터집니다(겹마다 14 피해, 겹의 절반이 곁으로 번짐).',
    targeting: { type: 'global' },
    effects: [{ kind: 'sporeStorm', duration: 15, mul: 3, passRadius: 140, perStack: 14, spreadRadius: 120 }],
    fx: { shake: 0.35, flash: true, particles: 'smoke', color: AMBER },
  },
  mechanic: {
    type: 'crystalChain',
    name: '결정화 연쇄',
    description: '충전(35초)이 차면 눌러서(조준 없음) 지도 위 잠식된 적을 모두 결정으로 터뜨립니다. 적마다 쌓인 겹 × 14 피해를 받고(보스는 60%), 겹의 절반이 곁(120)의 다른 적에게 번집니다. 번진 겹은 이번에 터지지 않고 다음 연쇄를 기다립니다. 잠식된 적이 없으면 충전을 아낍니다.',
    recharge: 35,
    perStack: 14,
    spreadRadius: 120,
    spreadRatio: 0.5,
  },
  passive: {
    id: 'ev_corrodeRound',
    name: '잠식 탄',
    description: '에반의 병력이 적을 칠 때마다 잠식이 1겹씩 쌓입니다(최대 10겹, 보스도). 10겹이 가득 찬 적은 누구에게 맞든 받는 피해가 15% 늘어납니다. 8초 동안 다시 맞지 않으면 잠식이 모두 사라집니다.',
    modifiers: [{ stat: 'corrode', op: 'add', value: 1, filter: EV }],
  },
  doctrines: [
    { id: 'ev_docSpray', name: '표적 감염 교리', unlockLevel: 6,
      description: '잠식 탄 대신: 잠식이 2배 빨리(한 번 맞힐 때 2겹) 쌓이지만, 한 번에 한 적에게만 쌓입니다. 그 적이 가득 차거나 1.5초 넘게 맞지 않으면 다음에 맞힌 적으로 표적이 옮겨 갑니다. 잠식이 가득 찬 적이 쓰러지면 가까운 적 3기(180 안)에게 잠식이 5겹씩 옮겨 갑니다.',
      modifiers: [{ stat: 'corrode', op: 'add', value: 2, filter: EV }] },
    { id: 'ev_docSpore', name: '포자 폭발 교리', unlockLevel: 10,
      description: '잠식 탄 대신: 잠식이 10겹 차는 순간 그 적이 포자로 터집니다. 주변(80)의 적이 8 + 최대 체력의 1% 피해를 받고(보스는 비례 피해 1/4), 잠식은 0으로 돌아갑니다. 가득 찬 적이 더 큰 피해를 받는 효과는 없습니다.',
      modifiers: [{ stat: 'corrode', op: 'add', value: 1, filter: EV }] },
    { id: 'ev_docShell', name: '숙주화 교리', unlockLevel: 15,
      description: '잠식 탄 대신: 잠식이 가득 찬 채 쓰러진 적(보스·시설 제외)은 1초 뒤 그 자리에서 내 편 감염 병사로 일어나 20초 동안 싸웁니다(체력 35%, 공격력 -45%, 동시에 6기까지, 병력 상한에 들지 않음).',
      modifiers: [{ stat: 'corrode', op: 'add', value: 1, filter: EV }] },
  ],
  units: [
    {
      id: 'ev_rifle',
      name: '잠식 소총병',
      description: '팔에 결정이 엉겨 붙은 채로 아직 소총을 쏘는 소대원. 싸고, 뒤에서 꾸준히 잠식 탄을 박아 넣습니다.',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 320, armor: 2, moveSpeed: 60, attackDamage: 30, attackCooldown: 0.85, attackRange: 210, sightRange: 290 },
      projectile: { style: 'tracer', speed: 850, color: '#ffc870', trailLength: 8 },
      visual: { hull: 'chevron', size: 10, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'ev_charger',
      name: '잠식 돌격병',
      description: '총을 버리고 본능으로 달려드는 감염체. 빠르고, 할퀸 적의 피로 상처를 메웁니다(흡혈 15%).',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 495, armor: 2, moveSpeed: 92, attackDamage: 25, attackCooldown: 0.65, attackRange: 40, sightRange: 250, lifesteal: 0.15 },
      projectile: { style: 'beam', speed: 0, color: AMBER, trailLength: 0 },
      visual: { hull: 'chevron', size: 11, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'ev_flamer',
      name: '포자 화염병',
      description: '화염 방사기 연료통에 포자가 자라 버린 소대원. 불붙은 포자를 앞쪽 부채꼴로 뿌려 여럿을 한꺼번에 태우고, 맞은 적 모두에게 잠식을 쌓습니다.',
      side: 'player',
      tags: ['infantry', 'bio', 'armored'],
      cost: { alloy: 130, ether: 15 },
      buildTime: 8,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 615, armor: 3, moveSpeed: 58, attackDamage: 23, attackCooldown: 0.5, attackRange: 95, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: '#e8b048', cleave: { radius: 110, arc: 30, flame: true } },
      visual: { hull: 'diamond', size: 12, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'ev_hulk',
      name: '결정 거수 「옛 수송차」',
      description: '소대를 태우고 황무지로 나갔던 장갑 수송차가 군체와 한 몸이 되었습니다. 느리지만 아주 단단하고, 결정 덩이 앞발로 곁의 적을 한꺼번에 내리찍습니다.',
      side: 'player',
      tags: ['bio', 'vehicle', 'heavy', 'armored'],
      cost: { alloy: 290, ether: 50 },
      buildTime: 16,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 2460, armor: 6, moveSpeed: 44, attackDamage: 62, attackCooldown: 1.4, attackRange: 100, sightRange: 280 },
      projectile: { style: 'beam', speed: 0, color: AMBER, trailLength: 0, splashRadius: 50 },
      visual: { hull: 'hexagon', size: 20, locomotion: 'wheels' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'ev_sporeGrenade',
      name: '포자 수류탄',
      description: '지정한 곳(반경 110)에 포자 수류탄을 던집니다. 터지며 70 피해를 주고, 6초 동안 포자가 남아 안의 적에게 계속 피해를 주며 30% 느리게 합니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [
        { kind: 'damageArea', radius: 110, damage: 70 },
        { kind: 'zone', radius: 110, duration: 6, tickInterval: 0.5, damagePerTick: 6, slow: 0.3 },
      ],
      fx: { shake: 0.15, particles: 'smoke', color: '#c8a050' },
      glyph: '✹',
    },
    {
      id: 'ev_harden',
      name: '결정 갑각 경화',
      description: '모든 생체 병력의 갑각이 결정으로 굳어, 8초 동안 받는 피해가 25% 줄어듭니다.',
      cooldown: 50,
      etherCost: 35,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'buff', duration: 8, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.25, filter: BIO }] }],
      fx: { shake: 0.1, flash: true, particles: 'energy', color: AMBER },
      glyph: '⬢',
    },
    {
      id: 'ev_coverFire',
      name: '엄호 사격',
      description: '"엄호해!" 잠식 소총병과 포자 화염병의 공격 속도가 8초 동안 43% 빨라집니다.',
      cooldown: 45,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'buff', duration: 8, modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.3, filter: { unitIds: ['ev_rifle', 'ev_flamer'] } }] }],
      fx: { shake: 0.1, particles: 'energy', color: '#ffc870' },
      glyph: '➶',
    },
  ],
  deputy: {
    passive: {
      id: 'ev_deputyRegen',
      name: '감염 조직',
      description: '모든 병력이 초당 최대 체력의 0.2%씩 스스로 회복합니다. 생체 병력은 0.4%씩 더 회복합니다.',
      modifiers: [{ stat: 'regen', op: 'add', value: 0.002 }, { stat: 'regen', op: 'add', value: 0.004, filter: { tagsAny: ['bio'] } }],
    },
    skill: {
      id: 'ev_deputyGrenade',
      name: '포자 수류탄',
      description: '지정한 곳(반경 90)에 포자 수류탄을 던집니다. 터지며 50 피해를 주고, 5초 동안 안의 적에게 계속 피해를 주며 25% 느리게 합니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [
        { kind: 'damageArea', radius: 90, damage: 50 },
        { kind: 'zone', radius: 90, duration: 5, tickInterval: 0.5, damagePerTick: 5, slow: 0.25 },
      ],
      fx: { shake: 0.12, particles: 'smoke', color: '#c8a050' },
      glyph: '✹',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_evCarapace',
      name: '검은 갑각 두께',
      description: '에반의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (에반 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: EV }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: EV }],
      glyph: '⬣',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'ev_rifle' }, { type: 'unlockUnit', unitId: 'ev_charger' }, { type: 'unlockSkill', skillId: 'ev_sporeGrenade' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'ev_flamer' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'ev_hulk' }, { type: 'unlockSkill', skillId: 'ev_harden' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'ev_coverFire' },
      { type: 'skillTweak', skillId: 'ev_sporeGrenade', effectScale: 1.25, label: '포자 수류탄 피해 +25%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['ev_rifle'] } }, label: '잠식 소총병 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { unitIds: ['ev_flamer'] } }, label: '포자 화염병 사거리 +10%' },
      { type: 'skillTweak', skillId: 'ev_harden', cooldownMul: 0.8, label: '결정 갑각 경화 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['ev_hulk'] } }, label: '결정 거수 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: EV }, label: '에반의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'ev_sporeGrenade', cooldownMul: 0.8, label: '포자 수류탄 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: EV }, label: '에반의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: EV }, label: '[극의] 에반의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'ev_coverFire', cooldownMul: 0.75, label: '[극의] 엄호 사격 재사용 -25%' },
    ] },
  ],
};

export default commander;
