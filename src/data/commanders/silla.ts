import type { CommanderDef } from '../../engine/types';

/**
 * 실라 — 공생 기원 다섯 번째 사령관 (5.23). 칭호 「신경 직조자」.
 * 정체성: 사람이 아니다. 거미를 닮은 군체 개체로, 군체의 신경을 비단실처럼 자아낸다. 실라가 곧 군체의 연락망이다.
 * 아르케(군체 어미)를 섬기고, 에반의 머릿속에 군체의 목소리를 짜 넣은 것도 실라다. 말이 적고 속삭인다: "다 이어져 있어. 너도."
 * 셀린이 "변이해 오래 버티고", 아르케가 "낳아 넓히고", 베스파가 "빼앗고", 에반이 "결정을 심어 터뜨린다"면, 실라는 "잇는다":
 * 곁의 병력끼리 신경 실로 이어져 덜 맞고(실마다 -4%, 4가닥까지), 장치를 누르면 모든 실이 번개가 되어 실을 건너는 적을 태운다.
 */
const IDS = ['sl_spinner', 'sl_webber', 'sl_cocoon', 'sl_weaver'];
const SL = { unitIds: IDS };
const PEARL = '#ece6d6';
const GOLD = '#ffe2a0';

const commander: CommanderDef = {
  id: 'silla',
  name: '실라',
  title: '신경 직조자',
  origin: '공생',
  description: '거미를 닮은 군체 개체. 군체의 신경을 비단실처럼 자아내며, 실라 자신이 곧 군체의 연락망입니다. 곁의 병력끼리 가는 진주빛 신경 실로 이어져 서로의 피해를 나눠 받고, 신호 한 번에 모든 실이 번개로 타오릅니다. "다 이어져 있어. 너도."',
  themeColor: PEARL,
  order: 40,
  startingSquad: [{ unitId: 'sl_spinner', count: 4 }, { unitId: 'sl_webber', count: 2 }],
  ultimate: {
    name: '전 군체 동기화',
    description: '15초 동안 내 병력이 거리와 상관없이 모두 한 신경망으로 이어집니다. 모든 병력이 실 4가닥을 다 이은 것처럼 덜 맞고, 각각 가장 가까운 둘과 이어진 실이 모두 번개가 되어 실 위의 적에게 번개 그물의 두 배 피해(초당 80)를 줍니다.',
    targeting: { type: 'global' },
    effects: [{ kind: 'hiveSync', duration: 15, mul: 2 }],
    fx: { shake: 0.3, flash: true, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'lightningNet',
    name: '번개 그물',
    description: '충전(35초)이 차면 눌러서(조준 없음) 6초 동안 지금 이어진 모든 신경 실을 번개로 바꿉니다. 실 위를 지나거나 실에 걸친 적은 초당 40 피해를 받습니다(장갑 4 무시). 병력이 움직이면 실도 따라 움직입니다. 이어진 실이 없으면 충전을 아낍니다.',
    recharge: 35,
    duration: 6,
    dps: 40,
    width: 18,
  },
  passive: {
    id: 'sl_nerveThread',
    name: '신경 실',
    description: '서로 160 안에 있는 내 병력은 자동으로 가는 신경 실로 이어집니다. 실 한 가닥마다 받는 피해가 4% 줄어듭니다(4가닥까지, 최대 -16%). 거대 직조충의 실은 260까지 닿습니다.',
    modifiers: [{ stat: 'nerveLink', op: 'add', value: 0.04 }],
  },
  doctrines: [
    // 셋 다 실은 그대로 잇고, 실이 하는 일이 바뀐다 (src/engine/sillaDoc.ts)
    { id: 'sl_docWide', name: '아픔 나누기 교리', unlockLevel: 6,
      description: '신경 실 대신: 실 가닥마다 받는 피해가 줄어드는 효과가 없습니다. 그 대신 실로 이어진 병력이 맞으면 피해의 절반을 실 건너 곁의 병력들이 나눠 받고, 실을 건너는 동안 그 몫의 4분의 1이 사라집니다(체력 30% 아래인 병력은 나눠 받지 않음). 한 병력에 몰린 공격을 무리가 함께 버팁니다.',
      modifiers: [{ stat: 'nerveLink', op: 'add', value: 0.04 }] },
    { id: 'sl_docThick', name: '얽어매기 교리', unlockLevel: 10,
      description: '신경 실 대신: 실 가닥마다 받는 피해가 줄어드는 효과가 없습니다. 그 대신 실라의 병력이 공격한 적에게 실이 3초 걸립니다. 서로 다른 병력의 실이 한 가닥 걸릴 때마다 그 적은 누구에게 맞든 피해 +6%, 이동 속도 -8%(5가닥까지, 피해 +30%·이동 -40%). 한 적을 여럿이 함께 노리세요.',
      modifiers: [{ stat: 'nerveLink', op: 'add', value: 0.04 }] },
    { id: 'sl_docPulse', name: '번개 실 교리', unlockLevel: 15,
      description: '신경 실 대신: 실에 늘 약한 번개가 흘러 실 위를 지나거나 걸친 적이 초당 10 피해를 받습니다(장갑 4 무시). 실이 60 더 멀리(220) 닿지만, 실 한 가닥마다 받는 피해는 2%만 줄어듭니다(최대 -8%). 병력을 넓게 펼쳐 울타리를 치세요.',
      modifiers: [{ stat: 'nerveLink', op: 'add', value: 0.02 }, { stat: 'nerveReach', op: 'add', value: 60 }] },
  ],
  units: [
    {
      id: 'sl_spinner',
      name: '실뜨기 거미',
      description: '긴 두 다리로 성큼성큼 내달리는 작은 군체. 머리 뒤로 신경 실을 길게 끌고 다닙니다. 싸고 빠르며, 달려든 자리마다 신경 실을 한 올씩 늘어뜨립니다.',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 55, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 385, armor: 2, moveSpeed: 100, attackDamage: 27, attackCooldown: 0.5, attackRange: 40, sightRange: 240 },
      projectile: { style: 'beam', speed: 0, color: PEARL, trailLength: 0 },
      visual: { hull: 'chevron', size: 8, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'sl_webber',
      name: '거미줄 사수',
      description: '머리에서 가로로 벌어진 뼈 활로 끈적한 실 뭉치를 멀리 쏘는 군체. 맞은 적은 실에 엉겨 1.5초 동안 40% 느려집니다.',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 110, ether: 15 },
      buildTime: 6,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 415, armor: 1, moveSpeed: 64, attackDamage: 50, attackCooldown: 1.0, attackRange: 250, sightRange: 300 },
      projectile: { style: 'grenade', speed: 520, color: PEARL, trailLength: 10, slow: { factor: 0.6, duration: 1.5 } },
      visual: { hull: 'diamond', size: 10, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'sl_cocoon',
      name: '고치 수호충',
      description: '온몸에 두꺼운 실 고치를 감은 거구. 고치가 갑옷이 되어 단단하고, 앞줄에서 적을 붙잡아 둡니다.',
      side: 'player',
      tags: ['infantry', 'bio', 'armored'],
      cost: { alloy: 130, ether: 20 },
      buildTime: 8,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 1160, armor: 5, moveSpeed: 60, attackDamage: 25, attackCooldown: 0.8, attackRange: 50, sightRange: 250 },
      projectile: { style: 'beam', speed: 0, color: PEARL, trailLength: 0 },
      visual: { hull: 'hexagon', size: 13, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'sl_weaver',
      name: '거대 직조충',
      description: '군체의 신경망을 짜는, 세 다리로 선 거대한 생물. 등에 솟은 두 뼈 기둥 사이에 베틀처럼 건 실을 뽑아 주변 병력을 260 거리까지 이어 주고, 육중한 다리로 곁의 적을 한꺼번에 내리찍습니다.',
      side: 'player',
      tags: ['bio', 'heavy', 'armored'],
      cost: { alloy: 340, ether: 80 },
      buildTime: 16,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 2830, armor: 6, moveSpeed: 40, attackDamage: 64, attackCooldown: 1.3, attackRange: 110, sightRange: 290, nerveReach: 100 },
      projectile: { style: 'beam', speed: 0, color: GOLD, trailLength: 0, splashRadius: 45 },
      visual: { hull: 'hexagon', size: 22, locomotion: 'legs' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'sl_webThrow',
      name: '거미줄 투척',
      description: '지정한 곳(반경 110)에 커다란 거미줄을 던집니다. 안의 적은 2초 동안 그 자리에 묶여 움직이지 못합니다(공격은 합니다, 보스는 0.8초).',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 110 },
      effects: [{ kind: 'web', radius: 110, seconds: 2 }],
      fx: { shake: 0.08, particles: 'energy', color: PEARL },
      glyph: '✳',
    },
    {
      id: 'sl_spur',
      name: '신경 자극',
      description: '신경 실로 짜릿한 신호를 흘려보냅니다. 지금 실로 이어진 내 병력의 공격 속도가 8초 동안 33% 빨라집니다.',
      cooldown: 45,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'nerveSpur', duration: 8, attackSpeed: 0.25 }],
      fx: { shake: 0.08, flash: true, particles: 'energy', color: GOLD },
      glyph: 'ϟ',
    },
    {
      id: 'sl_cocoonWrap',
      name: '고치 감싸기',
      description: '체력이 가장 낮은 내 병력 5기를 실 고치로 감쌉니다. 각각 최대 체력의 40%만큼 보호막을 8초 동안 두릅니다.',
      cooldown: 40,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'cocoonWrap', count: 5, shield: 0.4, duration: 8 }],
      fx: { shake: 0.05, particles: 'energy', color: PEARL },
      glyph: '◎',
    },
  ],
  deputy: {
    passive: {
      id: 'sl_deputyThread',
      name: '가는 신경 실',
      description: '서로 160 안에 있는 내 병력이 가는 신경 실로 이어집니다. 실 한 가닥마다 받는 피해가 3% 줄어듭니다(4가닥까지, 최대 -12%).',
      modifiers: [{ stat: 'nerveLink', op: 'add', value: 0.03 }],
    },
    skill: {
      id: 'sl_deputyWeb',
      name: '거미줄 투척',
      description: '지정한 곳(반경 90)에 거미줄을 던집니다. 안의 적은 1.5초 동안 그 자리에 묶입니다(보스는 0.6초).',
      cooldown: 36,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 90 },
      effects: [{ kind: 'web', radius: 90, seconds: 1.5 }],
      fx: { shake: 0.06, particles: 'energy', color: PEARL },
      glyph: '✳',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_slSilk',
      name: '질긴 신경 실',
      description: '실라의 병력 최대 체력이 랭크마다 6%, 공격력이 4% 늘어납니다. (실라 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 250, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: SL }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: SL }],
      glyph: '⌘',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'sl_spinner' }, { type: 'unlockUnit', unitId: 'sl_webber' }, { type: 'unlockSkill', skillId: 'sl_webThrow' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'sl_cocoon' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'sl_weaver' }, { type: 'unlockSkill', skillId: 'sl_spur' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'sl_cocoonWrap' },
      { type: 'skillTweak', skillId: 'sl_webThrow', cooldownMul: 0.85, label: '거미줄 투척 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['sl_spinner'] } }, label: '실뜨기 거미 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['sl_webber'] } }, label: '거미줄 사수 사거리 +8%' },
      { type: 'skillTweak', skillId: 'sl_spur', cooldownMul: 0.8, label: '신경 자극 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['sl_weaver'] } }, label: '거대 직조충 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: SL }, label: '실라의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'sl_cocoonWrap', cooldownMul: 0.8, label: '고치 감싸기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: SL }, label: '실라의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: SL }, label: '[극의] 실라의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'sl_webThrow', effectScale: 1.25, label: '[극의] 거미줄 투척 범위 효과 +25%' },
    ] },
  ],
};

export default commander;
