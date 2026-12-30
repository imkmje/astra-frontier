import type { CommanderDef } from '../../engine/types';

/**
 * 볼코바 — 강철 기원 사령관 (5.22). 칭호 「군집 의식 연구자」.
 * 정체성: 개척 연합 신경 연결 연구소 수석 연구원. 신경 연결 실험이 폭주해 그녀의 신경이 연구소 소형 작업 드론 수천 기와 이어졌다.
 * 연구소 의자에 남은 반쯤 기계인 몸은 중계기일 뿐, 진짜 그녀는 전장을 떠도는 드론 떼다.
 * 기계 떼의 두뇌: 그녀의 기계 병력마다 작은 드론 둘이 붙어 함께 쏘고(흩어진 몸),
 * 장치를 누르면 모든 드론이 병력을 떠나 한 곳에 모여 거대한 드론 떼 구조체가 된다(집결).
 */
const IDS = ['vk_frame', 'vk_warden', 'vk_beam', 'vk_proto'];
const VK = { unitIds: IDS };
const MACHINE = { tagsAny: ['mech' as const, 'vehicle' as const, 'drone' as const] };
const CYAN = '#5fe3ff';

const commander: CommanderDef = {
  id: 'volkova',
  name: '볼코바',
  title: '군집 의식 연구자',
  origin: '강철',
  description: '신경 연결 실험이 폭주해 연구소 작업 드론 수천 기와 신경이 이어져 버린 수석 연구원. 연구소 의자에 남은 몸은 중계기일 뿐, 진짜 그녀는 전장을 떠도는 드론 떼입니다. 기계 병력마다 그녀의 드론이 붙어 함께 쏘고, 신호 한 번에 드론이 모두 모여 거대한 구조체가 됩니다. "흥미롭군. 다시 해 봐."',
  themeColor: CYAN,
  order: 39,
  startingSquad: [{ unitId: 'vk_frame', count: 4 }, { unitId: 'vk_warden', count: 2 }],
  ultimate: {
    name: '군집 폭풍',
    description: '20초 동안 드론이 세 배로 불어납니다. 내 병력에 붙은 드론의 사격이 세 배가 되고, 드론 떼가 폭풍처럼 몰려나가 내 병력 곁(700)에 보이는 모든 적을 0.5초마다 각각 쫓아가 쏩니다(한 번에 8발, 발마다 16 피해).',
    targeting: { type: 'global' },
    effects: [{ kind: 'droneStorm', duration: 20, mul: 3, interval: 0.5, bolts: 8, boltDamage: 16, reach: 700 }],
    fx: { shake: 0.3, flash: true, particles: 'energy', color: CYAN },
  },
  mechanic: {
    type: 'droneSwarm',
    name: '집결',
    description: '충전(40초)이 차면 내 병력 곁(600 안)의 한 곳을 누릅니다. 모든 병력의 드론이 떠나 그곳에 모여 거대한 드론 떼 구조체가 되어 18초 동안 싸웁니다. 드론이 많을수록 크고 강합니다(드론 12기에 체력 1800, 적어도 드론 8기 크기). 모여 있는 동안 병력에는 드론이 없고, 구조체가 흩어지거나 부서지면 드론이 돌아옵니다.',
    unitId: 'vk_swarm',
    recharge: 40,
    maxDistance: 600,
    duration: 18,
    minDrones: 8,
    maxDrones: 48,
    power: 1,
  },
  passive: {
    id: 'vk_scatteredBody',
    name: '흩어진 몸',
    description: '볼코바의 기계 병력마다 작은 드론 2기가 따라다니며, 병력이 노리는 적을 1초마다 레이저로 함께 쏩니다(드론마다 5 피해, 장갑 3 무시).',
    modifiers: [{ stat: 'drone', op: 'add', value: 2, filter: VK }],
  },
  doctrines: [
    { id: 'vk_docEscort', name: '요격망 교리', unlockLevel: 6,
      description: '흩어진 몸 대신: 드론 2기가 쏘지 않고 곁 병력을 지킵니다. 병력이 받는 피해의 절반을 드론이 대신 맞습니다(드론마다 체력 130, 부서지면 10초 뒤 다시 생김). 군집 폭풍 동안에는 불어난 드론이 함께 쏩니다.',
      modifiers: [{ stat: 'drone', op: 'add', value: 2, filter: VK }] },
    { id: 'vk_docSwarm', name: '군집 사냥 교리', unlockLevel: 10,
      description: '흩어진 몸 대신: 드론이 병력 곁을 떠나 한 적에게 모두 몰려가 쏩니다(피해 1.3배). 볼코바 병력이 노리는 적 가운데 보스를 먼저, 없으면 체력이 가장 높은 적을 고릅니다.',
      modifiers: [{ stat: 'drone', op: 'add', value: 2, filter: VK }] },
    { id: 'vk_docMend', name: '자폭 드론 교리', unlockLevel: 15,
      description: '흩어진 몸 대신: 드론 2기가 쏘지 않고, 적이 병력 곁에 바싹 붙으면 돌진해 터집니다(반경 55, 65 피해). 터진 드론은 15초 뒤 다시 생깁니다. 군집 폭풍 동안에는 불어난 드론이 함께 쏩니다.',
      modifiers: [{ stat: 'drone', op: 'add', value: 2, filter: VK }] },
  ],
  units: [
    {
      id: 'vk_frame',
      name: '의체 보병',
      description: '연구소 경비원들이 입던 의체 골격을 볼코바의 신호로 움직입니다. 싸고, 뒤에서 꾸준히 쏩니다. 적의 방어력을 2 무시합니다. 어깨 곁에는 늘 드론 2기가 떠 있습니다.',
      side: 'player',
      tags: ['infantry', 'mech', 'light'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 220, armor: 1, moveSpeed: 62, attackDamage: 10, attackCooldown: 0.7, attackRange: 200, sightRange: 290 },
      projectile: { style: 'tracer', speed: 900, color: '#9ff0ff', trailLength: 8, armorPierce: 2 },
      visual: { hull: 'chevron', size: 10, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'vk_warden',
      name: '신경 연결 수호기',
      description: '조종석이 없는 두 다리 보행기. 볼코바의 신호가 곧 조종사입니다. 싸고 단단해 맨 앞에서 버티며, 짧은 충격 팔로 곁의 적을 밀어붙입니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 90, ether: 10 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 590, armor: 4, moveSpeed: 56, attackDamage: 16, attackCooldown: 0.85, attackRange: 70, sightRange: 260 },
      projectile: { style: 'beam', speed: 0, color: CYAN, trailLength: 0 },
      visual: { hull: 'square', size: 12, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'vk_beam',
      name: '실험 광선 포대',
      description: '연구소에서 끌고 나온 시험용 광선 장치를 다리 위에 얹었습니다. 느리지만 멀리서 장갑을 꿰뚫는 광선을 쏩니다.',
      side: 'player',
      tags: ['vehicle', 'siege'],
      cost: { alloy: 140, ether: 30 },
      buildTime: 9,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 360, armor: 2, moveSpeed: 36, attackDamage: 40, attackCooldown: 1.8, attackRange: 320, sightRange: 340 },
      projectile: { style: 'beam', speed: 0, color: CYAN, trailLength: 0, armorPierce: 6, linger: 0.2, beamWidth: 1.4 },
      visual: { hull: 'hexagon', size: 14, turret: { length: 16, width: 4 }, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'vk_proto',
      name: '시제 보행기 「프로토 0」',
      description: '볼코바가 몸을 잃기 전에 마지막으로 설계한 대형 보행기. 몸통의 집속 광선이 맞은 곳 주변을 함께 태웁니다. 등에는 드론이 내려앉는 둥지가 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 330, ether: 70 },
      buildTime: 16,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 2000, armor: 6, moveSpeed: 38, attackDamage: 48, attackCooldown: 1.5, attackRange: 210, sightRange: 300 },
      projectile: { style: 'beam', speed: 0, color: CYAN, trailLength: 0, splashRadius: 45, beamWidth: 1.6 },
      visual: { hull: 'hexagon', size: 20, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'vk_overload',
      name: '과부하 파동',
      description: '지정한 곳(반경 120)에서 드론들이 일부러 과부하를 일으킵니다. 80 피해를 주고, 3초 동안 안의 적을 35% 느리게 합니다.',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [
        { kind: 'damageArea', radius: 120, damage: 80 },
        { kind: 'zone', radius: 120, duration: 3, tickInterval: 0.5, damagePerTick: 0, slow: 0.35 },
      ],
      fx: { shake: 0.15, particles: 'energy', color: CYAN },
      glyph: '⌁',
    },
    {
      id: 'vk_nanoRepair',
      name: '나노 수복',
      description: '드론 떼가 지정한 곳(반경 150)의 내 병력에 내려앉아 상처를 메웁니다. 곧바로 체력 60을 회복하고, 5초 동안 초당 최대 체력의 3%씩 더 회복합니다.',
      cooldown: 40,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [
        { kind: 'heal', amount: 60, radius: 150 },
        { kind: 'buff', duration: 5, radius: 150, modifiers: [{ stat: 'regen', op: 'add', value: 0.03 }] },
      ],
      fx: { shake: 0.05, particles: 'energy', color: '#8dffe0' },
      glyph: '✚',
    },
    {
      id: 'vk_analyze',
      name: '표적 분석',
      description: '지정한 곳(반경 120)의 가장 큰 적 1기를 드론이 훑어 약점을 찾아냅니다. 그 적은 10초 동안 받는 피해가 30% 늘어납니다. 보스에게 좋습니다.',
      cooldown: 25,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'mark', radius: 120, duration: 10, damageTaken: 0.3, single: true }],
      fx: { shake: 0.05, particles: 'energy', color: CYAN },
      glyph: '◎',
    },
  ],
  deputy: {
    passive: {
      id: 'vk_deputyDrone',
      name: '빌려준 드론',
      description: '모든 병력의 공격력이 5% 늘어납니다. 기계(기계 보행·차량·드론) 병력마다 볼코바의 드론 1기가 따라다니며 함께 쏩니다(1초마다 5 피해).',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }, { stat: 'drone', op: 'add', value: 1, filter: MACHINE }],
    },
    skill: {
      id: 'vk_deputyAnalyze',
      name: '표적 분석',
      description: '지정한 곳(반경 100)의 가장 큰 적 1기가 8초 동안 받는 피해가 20% 늘어납니다.',
      cooldown: 30,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'mark', radius: 100, duration: 8, damageTaken: 0.2, single: true }],
      fx: { shake: 0.05, particles: 'energy', color: CYAN },
      glyph: '◎',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_vkRelay',
      name: '신호 증폭기',
      description: '볼코바의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (볼코바 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: VK }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: VK }],
      glyph: '⬡',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'vk_frame' }, { type: 'unlockUnit', unitId: 'vk_warden' }, { type: 'unlockSkill', skillId: 'vk_overload' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'vk_beam' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'vk_proto' }, { type: 'unlockSkill', skillId: 'vk_nanoRepair' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'vk_analyze' },
      { type: 'skillTweak', skillId: 'vk_overload', effectScale: 1.25, label: '과부하 파동 피해 +25%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['vk_warden'] } }, label: '신경 연결 수호기 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['vk_beam'] } }, label: '실험 광선 포대 사거리 +8%' },
      { type: 'skillTweak', skillId: 'vk_nanoRepair', cooldownMul: 0.8, label: '나노 수복 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['vk_proto'] } }, label: '프로토 0 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: VK }, label: '볼코바의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'vk_overload', cooldownMul: 0.8, label: '과부하 파동 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: VK }, label: '볼코바의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: VK }, label: '[극의] 볼코바의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'vk_analyze', cooldownMul: 0.75, label: '[극의] 표적 분석 재사용 -25%' },
    ] },
  ],
};

export default commander;
