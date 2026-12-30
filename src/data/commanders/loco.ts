import type { CommanderDef } from '../../engine/types';

/**
 * 로코 — 고철 기원 다섯 번째 사령관 (5.24). 칭호 「궤도 기관사」.
 * 정체성: 예순 넘은 옛 개척 연합 철도국 기관사. 증기·석탄·선로. 연합이 버린 화물선을 잔해 군단이 차지해 돌리는 걸(외전 「열차 강도」) 못마땅해한다.
 * 그리트가 "쓰러진 내 편을 다시 세우고", 마그나가 "싸움터의 쇳덩이를 쓰고", 브란이 "거신을 몰고", 이그나가 "녹여 붓는다"면, 로코는 "선로를 깐다":
 * 두 점을 이어 선로를 깔면 무장 열차가 그 위를 오가며 쏘고, 선로 곁의 병력은 빨라지고 증기로 고쳐진다.
 */
const IDS = ['lc_stoker', 'lc_signal', 'lc_railcar', 'lc_crane'];
const LC = { unitIds: IDS };
const COAL = '#ff9a3c';
const STEAM = '#e8e4dc';

const commander: CommanderDef = {
  id: 'loco',
  name: '로코',
  title: '궤도 기관사',
  origin: '고철',
  description: '옛 개척 연합 철도국의 늙은 기관사. 선로가 끊긴 뒤에도 기관차를 놓지 않았습니다. 싸움터에 선로를 깔아 무장 열차를 달리게 하고, 선로 곁의 병력을 증기로 고쳐 앞으로 밀어 보냅니다. "기적이 울리면 비켜. 기차는 안 서."',
  themeColor: '#d9733b',
  order: 41,
  startingSquad: [{ unitId: 'lc_stoker', count: 5 }, { unitId: 'lc_signal', count: 1 }],
  ultimate: {
    name: '폭주 기관차',
    description: '보일러를 한계까지 달군 기관차를 제동 없이 풀어 보냅니다. 조준한 선(길이 900)을 2.6초 만에 내달리며 길 위(폭 90)의 적을 한 번씩 들이받아 220 피해를 주고 옆으로 튕겨 냅니다(보스·시설은 튕기지 않음). 끝에 닿으면 보일러가 터져 반경 220 안의 적에게 650 피해를 줍니다. 보스는 70%만 받습니다. 지도를 누르면 그곳에서 터지도록 기지 쪽에서 달려오고, 끌면 끈 곳에서 그 방향으로 달립니다.',
    targeting: { type: 'line', length: 900, width: 90 },
    effects: [],
    special: { kind: 'runawayTrain', unitId: 'lc_runaway', duration: 2.6, width: 90, ramDamage: 220, push: 70, blastRadius: 220, blastDamage: 650, bossMul: 0.7 },
    fx: { shake: 0.4, flash: true, particles: 'debris', color: COAL },
  },
  mechanic: {
    type: 'railway',
    name: '선로 깔기',
    description: '충전(30초)이 차면 두 점을 골라 선로를 깝니다. 첫 점은 아군 곁(450 안), 길이는 900까지(더 멀면 900에서 잘림). 선로는 45초 동안 남으며, 한 번에 1개만 깔 수 있습니다(새로 깔면 이전 선로는 사라짐). 무장 열차가 선로 위를 오가며 곁(160)의 적을 쏩니다. 선로 위와 곁(60)의 내 병력은 이동 속도가 60% 빨라집니다.',
    trainId: 'lc_train',
    recharge: 30,
    maxDistance: 450,
    maxLength: 900,
    duration: 45,
    trainSpeed: 110,
    speedBuff: 0.6,
    buffWidth: 60,
  },
  passive: {
    id: 'lc_steamCare',
    name: '증기 정비',
    description: '깔린 선로에서 150 안에 있는 내 병력은 증기로 고쳐져, 초당 최대 체력의 0.5%를 회복합니다.',
    modifiers: [{ stat: 'steamRepair', op: 'add', value: 0.005 }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 선로와 열차를 쓰는 방식이 바뀐다 (규칙은 engine/locoDoc.ts, id 로 갈라 넣는다)
    { id: 'lc_docWide', name: '열차포 교리', unlockLevel: 6,
      description: '증기 정비 대신: 무장 열차가 오가지 않고 선로 한가운데로 가 멈춰 서서 포대가 됩니다(사거리 160 → 240). 선로 곁(150)의 내 병력은 받는 피해가 10% 줄어듭니다. 그 대신 선로 곁 이동 속도는 빨라지지 않습니다. 지킬 곳에 선로를 까세요.',
      modifiers: [] },
    { id: 'lc_docArmored', name: '돌격 열차 교리', unlockLevel: 10,
      description: '증기 정비 대신: 무장 열차가 쏘지 않고 1.6배 빠르게 달리며 길을 막는 적을 들이받습니다. 130 피해를 주고 선로 옆으로 밀쳐 0.5초 넘어뜨립니다(보스·시설은 피해만, 같은 적은 1.5초에 한 번). 적 무리를 가로질러 선로를 까세요.',
      modifiers: [] },
    { id: 'lc_docExpress', name: '수송 열차 교리', unlockLevel: 15,
      description: '증기 정비에 더해: 새 병력이 기지 대신 선로 끝에서 내립니다. 선로가 깔려 있는 동안, 새로 뽑은 병력은 선로의 두 끝 가운데 기지에서 먼 쪽에서 열차에서 내립니다. 내린 병력은 10초 동안 증기에 싸여 받는 피해가 30% 줄어듭니다. 기지 주변(650)에 적이 2기 이상 들어오면 새 병력은 기지에서 내려 기지를 지킵니다. 선로 곁에서 초당 0.5%씩 회복하는 증기 정비는 그대로 남습니다.',
      modifiers: [{ stat: 'steamRepair', op: 'add', value: 0.005 }] },
  ],
  units: [
    {
      id: 'lc_stoker',
      name: '화부',
      description: '기관실에서 석탄을 퍼 넣던 일꾼들. 그을린 작업복에 삽 한 자루를 들고, 가까이 붙어 달군 삽으로 내리칩니다. 싸고 많이 뽑힙니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 375, armor: 2, moveSpeed: 62, attackDamage: 21, attackCooldown: 0.6, attackRange: 45, sightRange: 240 },
      projectile: { style: 'beam', speed: 0, color: COAL, trailLength: 0 },
      visual: { hull: 'square', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'lc_signal',
      name: '신호수',
      description: '깃발과 신호탄으로 열차를 부리던 철도원. 멀리서 신호탄을 쏘아 적을 맞히고, 맞은 적은 번쩍이는 빛에 1초 동안 25% 느려집니다.',
      side: 'player',
      tags: ['infantry', 'light', 'support'],
      cost: { alloy: 100, ether: 10 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 455, armor: 1, moveSpeed: 60, attackDamage: 34, attackCooldown: 0.9, attackRange: 240, sightRange: 300 },
      projectile: { style: 'tracer', speed: 760, color: '#ffd36b', trailLength: 12, slow: { factor: 0.75, duration: 1 } },
      visual: { hull: 'diamond', size: 9, turret: { length: 8, width: 2 }, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'lc_railcar',
      name: '장갑 객차',
      description: '객차에 철판을 몇 겹 덧대고 바퀴를 단 차량. 단단해서 앞줄을 막고, 창문 틈으로 기관총을 쏩니다.',
      side: 'player',
      tags: ['vehicle', 'armored'],
      cost: { alloy: 150, ether: 20 },
      buildTime: 8,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 1230, armor: 6, moveSpeed: 50, attackDamage: 19, attackCooldown: 0.45, attackRange: 150, sightRange: 260 },
      projectile: { style: 'tracer', speed: 820, color: '#ffcf7a', trailLength: 10 },
      visual: { hull: 'capsule', size: 15, turret: { length: 9, width: 3 }, locomotion: 'wheels' },
      role: 'front',
    },
    {
      id: 'lc_crane',
      name: '증기 기중기',
      description: '선로를 놓던 거대한 증기 기중기. 긴 팔 끝의 갈고리를 던져 적을 맞히고, 맞은 적을 제 쪽으로 90만큼 끌어옵니다(보스·시설은 끌리지 않음). 몸이 매우 단단합니다.',
      side: 'player',
      tags: ['vehicle', 'heavy', 'armored'],
      cost: { alloy: 350, ether: 80 },
      buildTime: 16,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 3080, armor: 6, moveSpeed: 38, attackDamage: 110, attackCooldown: 1.8, attackRange: 230, sightRange: 300 },
      projectile: { style: 'rail', speed: 0, color: '#c9c2b4', trailLength: 0, beamWidth: 1.6, hook: 90 },
      visual: { hull: 'hexagon', size: 21, turret: { length: 18, width: 3 }, locomotion: 'tracks' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'lc_coal',
      name: '석탄 투척',
      description: '불붙은 석탄을 한 삽 가득 던집니다. 지정한 곳(반경 110)의 적에게 90 피해와 화상 2겹을 주고, 5초 동안 불타는 석탄이 남아 0.5초마다 8 피해를 줍니다.',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [
        { kind: 'damageArea', radius: 110, damage: 90, burn: 2 },
        { kind: 'zone', radius: 110, duration: 5, tickInterval: 0.5, damagePerTick: 8 },
      ],
      fx: { shake: 0.12, particles: 'sparks', color: COAL },
      glyph: '♨',
    },
    {
      id: 'lc_whistle',
      name: '기적 소리',
      description: '귀를 찢는 기적을 울립니다. 지정한 곳(반경 220)의 적은 1초 동안 공격을 멈추고 달아납니다. 보스와 정해진 길을 달리는 적은 1초 동안 느려지기만 합니다.',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 220 },
      effects: [{ kind: 'fear', radius: 220, seconds: 1, bossSlow: 1 }],
      fx: { shake: 0.1, particles: 'smoke', color: STEAM },
      glyph: '♪',
    },
    {
      id: 'lc_brake',
      name: '비상 제동',
      description: '모든 병력에게 비상 제동 신호를 보냅니다. 6초 동안 내 병력이 받는 피해가 30% 줄어듭니다.',
      cooldown: 40,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'buff', modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.3 }], duration: 6 }],
      fx: { shake: 0.06, flash: true, particles: 'sparks', color: '#ffd36b' },
      glyph: '⊘',
    },
  ],
  deputy: {
    passive: {
      id: 'lc_deputyTimetable',
      name: '정시 운행',
      description: '로코가 짠 시간표대로 움직입니다. 모든 병력의 이동 속도가 5% 빨라지고, 장갑이 1 늘어납니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.05 }, { stat: 'armor', op: 'add', value: 1 }],
    },
    skill: {
      id: 'lc_deputyCoal',
      name: '석탄 투척',
      description: '불붙은 석탄을 던집니다. 지정한 곳(반경 90)의 적에게 60 피해와 화상 1겹을 주고, 4초 동안 불타는 석탄이 남아 0.5초마다 6 피해를 줍니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [
        { kind: 'damageArea', radius: 90, damage: 60, burn: 1 },
        { kind: 'zone', radius: 90, duration: 4, tickInterval: 0.5, damagePerTick: 6 },
      ],
      fx: { shake: 0.08, particles: 'sparks', color: COAL },
      glyph: '♨',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_lcBoiler',
      name: '고압 보일러',
      description: '로코의 병력과 무장 열차의 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (로코 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [
        { stat: 'maxHp', op: 'mul', value: 0.06, filter: { unitIds: [...IDS, 'lc_train'] } },
        { stat: 'attackDamage', op: 'mul', value: 0.04, filter: { unitIds: [...IDS, 'lc_train'] } },
      ],
      glyph: '⌘',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'lc_stoker' }, { type: 'unlockUnit', unitId: 'lc_signal' }, { type: 'unlockSkill', skillId: 'lc_coal' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'lc_railcar' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'lc_crane' }, { type: 'unlockSkill', skillId: 'lc_whistle' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'lc_brake' },
      { type: 'skillTweak', skillId: 'lc_coal', cooldownMul: 0.85, label: '석탄 투척 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['lc_stoker'] } }, label: '화부 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['lc_signal'] } }, label: '신호수 사거리 +8%' },
      { type: 'skillTweak', skillId: 'lc_whistle', cooldownMul: 0.8, label: '기적 소리 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['lc_crane'] } }, label: '증기 기중기 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: LC }, label: '로코의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'lc_brake', cooldownMul: 0.8, label: '비상 제동 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.15, filter: { unitIds: ['lc_train'] } }, label: '무장 열차 최대 체력 +15%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: LC }, label: '로코의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: LC }, label: '[극의] 로코의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'lc_coal', effectScale: 1.25, label: '[극의] 석탄 투척 범위 효과 +25%' },
    ] },
  ],
};

export default commander;
