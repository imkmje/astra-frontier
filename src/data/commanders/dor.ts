import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 도르 — 파수 기원의 첫 사령관 (5.193). 칭호 「대열장」. 영웅형이 아닌 일반형.
 * 정체성: 천 년 동안 문을 지키던 돌 파수꾼. 지킬 문이 없어진 뒤 이레가 쥐여 준 호미로 밭을 갈다가, 밭을 지키려고 스스로 방위대에 들어왔다.
 *   느리고 우직하다. 말을 뚝뚝 끊어 하고, 틈만 나면 농사 자랑을 한다. "선다. 민다. …무. 잘 자랐다."
 *  - 고유 장치 「어깨 맞대기」: 가까운 병력이 줄지어 서서 적을 밀며 나아간다. (규칙은 engine/phalanx.ts)
 *  - 패시브 「줄 맞춰 서기」: 곁에 셋 이상 서 있는 병력이 조금씩 회복한다.
 *  - 궁극기 「성문이 걷는다」: 거대한 성문이 솟아 적을 밀며 걷다가 닫힌다.
 * 병력은 돌 파수꾼: 돌 방패병 · 긴 창병 · 걷는 성문.
 */
const IDS = ['dr_shield', 'dr_pike', 'dr_gate'];
const MINE: UnitFilter = { unitIds: IDS };
const GOLD = '#ffd98a';

const commander: CommanderDef = {
  id: 'dor',
  name: '도르',
  title: '대열장',
  origin: '파수',
  description: '“선다. 민다. …무. 잘 자랐다.” 천 년 동안 문을 지키다가 이제는 밭을 지키는 돌 파수꾼. 병력을 줄지어 세우고, 어깨를 맞댄 채 적을 밀어냅니다. 함께 모여 있을수록 강합니다.',
  themeColor: '#7fc4a8',
  order: 67,
  startingSquad: [{ unitId: 'dr_shield', count: 3 }, { unitId: 'dr_pike', count: 2 }],
  ultimate: {
    name: '성문이 걷는다',
    description: '누른 곳을 지나는 길(폭 320)의 한쪽 끝에서 거대한 돌 성문이 솟아, 내 병력 쪽에서 적 쪽으로 620을 걸어갑니다. 앞을 막은 적은 문에 밀려나며 초당 110 피해를 받습니다. 다 걸으면 문이 닫히며 앞(130)의 적에게 420 피해를 주고 2초 동안 기절시킵니다. 보스는 밀리지 않고 느려집니다.',
    targeting: { type: 'point', previewRadius: 160 },
    effects: [],
    special: { kind: 'gateWalk', reach: 620, width: 320, rise: 1, speed: 95, dps: 110, slam: 420, stun: 2, blast: 130, shut: 1.4 },
    fx: { shake: 0.12, flash: false, particles: 'sparks', color: GOLD },
  },
  mechanic: {
    type: 'phalanx',
    name: '어깨 맞대기',
    description: '누른 곳에서 가장 가까운 병력 주변(220)의 병력이 10기까지 줄지어 서서, 6초 동안 누른 쪽으로 적을 밀며 나아갑니다. 앞줄에는 돌 방패병과 걷는 성문이 섭니다. 밀리는 적은 초당 30 피해를 받고 30% 느려지며, 줄에 선 병력은 받는 피해가 25% 줄어듭니다. 보스와 시설은 밀리지 않습니다. 줄이 흩어진 뒤 18초가 지나면 다시 쓸 수 있습니다.',
    recharge: 18, maxDistance: 620, gather: 220, max: 10, duration: 6, speed: 46, dps: 30, guard: 0.25,
  },
  passive: {
    id: 'dr_tidy',
    name: '줄 맞춰 서기',
    description: '도르의 병력은 곁(110)에 아군이 셋 이상 서 있으면 초당 최대 체력의 0.7%를 회복합니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 어깨 맞대기의 규칙이 바뀐다 (규칙은 engine/phalanx.ts, id 로 갈라 넣는다)
    { id: 'dr_docWide', name: '넓은 이랑 교리', unlockLevel: 6,
      description: '줄 맞춰 서기 대신: 어깨 맞대기에 병력이 14기까지 서고, 줄이 지나간 땅이 6초 동안 이랑이 되어 그 위의 적을 35% 느리게 합니다.',
      modifiers: [] },
    { id: 'dr_docWall', name: '돌담 교리', unlockLevel: 10,
      description: '줄 맞춰 서기 대신: 어깨 맞대기로 나아가지 않고 그 자리에서 9초 동안 버팁니다. 줄에 선 병력은 받는 피해가 45% 줄고, 가까이(90)에서 때린 적에게 피해의 35%를 되돌립니다.',
      modifiers: [] },
    { id: 'dr_docPlough', name: '되돌아오는 쟁기 교리', unlockLevel: 15,
      description: '줄 맞춰 서기 대신: 다 나아간 줄이 4초 동안 뒤로 물러나며, 앞(70)의 적을 함께 끌고 옵니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'dr_shield',
      name: '돌 방패병',
      description: '제 몸만 한 돌 방패를 든 파수꾼. 매우 튼튼하고, 방패로 앞의 적을 함께 밀쳐 때립니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 85, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 600, armor: 5, moveSpeed: 60, attackDamage: 35, attackCooldown: 1.15, attackRange: 40, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 40, arc: 80 } },
      visual: { hull: 'square', size: 11, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'dr_pike',
      name: '긴 창병',
      description: '긴 돌 창을 든 파수꾼. 방패병 뒤에 서서 앞(100)의 적을 한 줄로 꿰뚫습니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 85, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 380, armor: 2, moveSpeed: 62, attackDamage: 62, attackCooldown: 1.3, attackRange: 100, sightRange: 270 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 100, arc: 24 } },
      visual: { hull: 'triangle', size: 9, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'dr_gate',
      name: '걷는 성문',
      description: '두 다리로 걷는 돌 성문. 문짝으로 앞의 적을 한꺼번에 후려치고, 곁(130)의 아군이 받는 피해를 10% 줄여 줍니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['heavy', 'armored'],
      cost: { alloy: 250, ether: 45 },
      buildTime: 11,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1650, armor: 7, moveSpeed: 48, attackDamage: 110, attackCooldown: 2, attackRange: 52, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 66, arc: 120 } },
      aura: { id: 'aura_drGate', radius: 130, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.1 }] },
      visual: { hull: 'square', size: 18, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'dr_stomp',
      name: '발 구르기',
      description: '지정한 곳(반경 190)의 아군 병력이 함께 발을 구릅니다. 저마다 주변(70)의 적에게 90 피해를 주고 3초 동안 30% 느리게 합니다. 한 적에게 여러 기가 겹치면 한 기마다 피해가 35씩 늘어납니다(4기까지).',
      cooldown: 16,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 190 },
      effects: [{ kind: 'stomp', radius: 190, reach: 70, damage: 90, per: 35, slow: 0.3, sec: 3 }],
      fx: { shake: 0.02, particles: 'debris', color: GOLD },
      glyph: '▼',
    },
    {
      id: 'dr_furrow',
      name: '이랑 갈기',
      description: '가까운 아군에게서 멀어지는 쪽으로 땅이 길게(340) 솟습니다. 그 위의 적은 150 피해를 받고 1초 동안 떠오릅니다. 솟은 땅은 6초 동안 남아 지나는 적을 35% 느리게 합니다.',
      cooldown: 19,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 60, fixed: true },
      effects: [{ kind: 'furrow', length: 340, half: 40, damage: 150, lift: 1, slow: 0.35, sec: 6 }],
      fx: { shake: 0.03, particles: 'debris', color: GOLD },
      glyph: '≋',
    },
    {
      id: 'dr_snack',
      name: '새참',
      description: '지정한 곳(반경 180)의 아군이 쉬면서 5초에 걸쳐 최대 체력의 26%를 회복합니다. 곁(110)에 아군이 셋 이상 있는 병력은 10초 동안 최대 체력 10%의 보호막도 얻습니다.',
      cooldown: 24,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'snack', radius: 180, heal: 0.26, sec: 5, shield: 0.1 }],
      fx: { shake: 0, particles: 'energy', color: '#d8f0a0' },
      glyph: '✚',
    },
  ],
  deputy: {
    passive: {
      id: 'dr_deputyStand',
      name: '버티는 법',
      description: '도르가 서는 법을 가르쳐 줍니다. 모든 병력의 최대 체력이 3%, 장갑이 1 늘어납니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'armor', op: 'add', value: 1 }],
    },
    skill: {
      id: 'dr_deputyFurrow',
      name: '이랑 갈기',
      description: '가까운 아군에게서 멀어지는 쪽으로 땅이 길게(320) 솟습니다. 그 위의 적은 130 피해를 받고 0.8초 동안 떠오릅니다. 솟은 땅은 5초 동안 남아 지나는 적을 30% 느리게 합니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 60, fixed: true },
      effects: [{ kind: 'furrow', length: 320, half: 38, damage: 130, lift: 0.8, slow: 0.3, sec: 5 }],
      fx: { shake: 0.03, particles: 'debris', color: GOLD },
      glyph: '≋',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_drStone',
      name: '다시 새긴 문양',
      description: '도르의 병력 최대 체력이 랭크마다 6%, 대열에서 곁의 아군 하나마다 얻는 힘이 0.5%p 늘어납니다. (도르 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'rank', op: 'add', value: 0.005, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'dr_pike' }, { type: 'unlockUnit', unitId: 'dr_shield' }, { type: 'unlockSkill', skillId: 'dr_stomp' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['dr_shield'] } }, label: '돌 방패병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'dr_gate' }, { type: 'unlockSkill', skillId: 'dr_furrow' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'dr_snack' },
      { type: 'skillTweak', skillId: 'dr_stomp', cooldownMul: 0.85, label: '발 구르기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['dr_pike'] } }, label: '긴 창병 공격력 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['dr_gate'] } }, label: '걷는 성문 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'dr_furrow', cooldownMul: 0.8, label: '이랑 갈기 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['dr_gate'] } }, label: '걷는 성문 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '도르의 병력 공격력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'dr_snack', cooldownMul: 0.8, label: '새참 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.08, filter: { unitIds: ['dr_pike'] } }, label: '긴 창병 공격 속도 +9%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.08, filter: MINE }, label: '도르의 병력 이동 속도 +8%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 도르의 병력 최대 체력 +6%' },
      { type: 'skillTweak', skillId: 'dr_stomp', cooldownMul: 0.75, label: '[극의] 발 구르기 재사용 -25%' },
    ] },
  ],
};

export default commander;
