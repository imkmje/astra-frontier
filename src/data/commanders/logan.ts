import type { CommanderDef } from '../../engine/types';

/**
 * 로건 — 수호·결전 병기형.
 * 정체성: "멈춰 서서 버틸수록 강해진다" + 단 하나의 거대 전함 「바위성채」.
 * 고유 장치: 성채 주포 (바위성채가 살아 있는 동안 충전 → 직접 조준 사격).
 * 아이언클레드(공성 모드·포격)와 겹치지 않게, 로건은 방어(피해 감소·방벽·체력)와 대형 병기 하나에 집중한다.
 */
const commander: CommanderDef = {
  id: 'logan',
  name: '로건',
  title: '수호 결전 사령관',
  description:
    '방벽과 엄폐 진형으로 전선을 굳히고, 거대 전함 「바위성채」의 주포로 승부를 끝내는 지휘관. 움직이지 않고 버틸수록 단단해집니다.',
  themeColor: '#8ea8ff',
  order: 3,
  startingSquad: [{ unitId: 'lgn_bulwarkGuard', count: 5 }],
  passive: {
    id: 'lgn_ironFormation',
    name: '철벽 진형',
    description:
      '제자리에서 1.5초 이상 진형을 지킨 아군은 받는 피해가 8% 줄어듭니다. 진형을 지키는 아군 주변의 중장갑 아군은 최대 체력이 15% 늘어납니다.',
    modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.08, whenHolding: true }],
    auras: [
      {
        id: 'lgn_formationAura',
        radius: 170,
        sourceHolding: true,
        includeSelf: true,
        modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.15, filter: { tagsAny: ['heavy'] } }],
      },
    ],
  },
  ultimate: {
    name: '바위성채 최후 방어',
    description: '기지 주변에 25초 동안 큰 방벽(반경 320)을 세웁니다. 방벽은 적을 밖으로 밀어내고 날아오는 탄을 막으며(내구도 10000), 지도 위 모든 아군은 그동안 받는 피해가 40% 줄어듭니다.',
    targeting: { type: 'global' },
    effects: [
      { kind: 'barrier', radius: 320, hp: 10000, duration: 25 },
      { kind: 'buff', duration: 25, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.4 }] },
    ],
    fx: { shake: 0.5, flash: true, particles: 'debris', color: '#8ea8ff' },
  },
  mechanic: {
    type: 'titanCannon',
    name: '성채 주포',
    description: '바위성채가 살아 있는 동안 주포가 34초에 걸쳐 충전됩니다. 다 차면 성채에서 900 거리 안 어디든 초대형 포탄(피해 560)을 떨어뜨립니다.',
    unitId: 'lgn_rockCitadel',
    chargeTime: 34,
    range: 900,
    damage: 560,
    radius: 150,
    flightTime: 1.8,
  },
  doctrines: [
    { id: 'lg_docUnbroken', name: '방패 방벽', unlockLevel: 6,
      description: '철벽 진형 대신: 3초 멈춰 선 방벽 수호병은 제 주변(60)에 작은 방벽(내구 300)을, 바위성채는 반경 200 안에 큰 방벽(내구 1500)을 폅니다. 방벽은 적을 밀어내고 날아오는 탄을 막습니다. 움직이면 걷히고, 깨지면 20~25초 동안 다시 펴지 못하며, 방벽을 편 동안은 쏘지 못합니다(주포 충전은 그대로).',
      modifiers: [] },
    { id: 'lg_docCounter', name: '성채 진격', unlockLevel: 10,
      description: '철벽 진형 대신: 바위성채의 비용이 15% 줄고 이동 속도가 50% 빨라집니다. 성채가 움직이는 동안(멈추고 5초까지) 반경 220 안의 아군은 받는 피해가 20% 줄고 공격 속도가 18% 빨라집니다. 성채 주포는 진격하는 동안에만 충전되는 대신 1.25배 빨리 찹니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.5, filter: { unitIds: ['lgn_rockCitadel'] } }, { stat: 'unitCost', op: 'mul', value: -0.15, filter: { unitIds: ['lgn_rockCitadel'] } }] },
    { id: 'lg_docVanguard', name: '전진 거점', unlockLevel: 15,
      description: '철벽 진형 대신: 바위성채가 기지에서 400 넘게 나가 있으면, 새로 나온 병력이 기지가 아니라 성채 곁에 나타나고, 집결지가 있으면 그리로 갑니다(기지 반경 350 안에 적이 있으면 기지에서 나옵니다). 그만큼 기지 곁에 남는 병력은 줄어듭니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'lgn_bulwarkGuard',
      name: '방벽 수호병',
      description: '대형 방패를 든 전열 보병. 화력은 약하지만 단단해서 앞줄에서 적의 공격을 받아 냅니다.',
      side: 'player',
      tags: ['infantry', 'armored'],
      cost: { alloy: 60, ether: 0 },
      buildTime: 7,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: {
        maxHp: 355, armor: 4, maxShield: 60, shieldRegen: 4, moveSpeed: 50,
        attackDamage: 18, attackCooldown: 0.7, attackRange: 120, sightRange: 260,
      },
      projectile: { style: 'bullet', speed: 600, color: '#c9d6ff', trailLength: 8, splashRadius: 0 },
      visual: { hull: 'square', size: 12, turret: { length: 8, width: 3 }, locomotion: 'foot' },
    },
    {
      id: 'lgn_rockCitadel',
      name: '거대 전함 「바위성채」',
      description:
        '부유 장갑 요새. 세 문의 포신으로 한꺼번에 포탄을 퍼붓고, 살아 있는 동안 「성채 주포」를 충전합니다. 전장에 1기만 둘 수 있습니다.',
      side: 'player',
      tags: ['vehicle', 'heavy', 'armored', 'siege'],
      cost: { alloy: 380, ether: 110 },
      buildTime: 30,
      unlockLevel: 1,
      deployMode: 'factory',
      maxActive: 1,
      stats: {
        maxHp: 2680, armor: 8, maxShield: 400, shieldRegen: 10, moveSpeed: 22,
        attackDamage: 40, attackCooldown: 1.2, attackRange: 320, targets: ['ground', 'structure'], sightRange: 380,
      },
      projectile: { style: 'shell', speed: 360, color: '#c9d6ff', trailLength: 14, splashRadius: 40, arc: true, volley: 3 },
      visual: { hull: 'hexagon', size: 34, turret: { length: 26, width: 8, barrels: 3 }, locomotion: 'hover' },
    },
    {
      id: 'lgn_ironHowitzer',
      name: '철갑 포격차',
      description: '두꺼운 장갑을 두른 중거리 포격 차량. 전열 뒤에서 뭉친 적에게 범위 포격을 퍼붓습니다.',
      side: 'player',
      tags: ['vehicle', 'siege', 'heavy', 'armored'],
      cost: { alloy: 180, ether: 0 },
      buildTime: 10,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: {
        maxHp: 580, armor: 5, moveSpeed: 42, attackDamage: 44, attackCooldown: 2.1, attackRange: 290,
        targets: ['ground', 'structure'], sightRange: 320,
      },
      projectile: { style: 'shell', speed: 380, color: '#a9bcff', trailLength: 14, splashRadius: 55, arc: true },
      visual: { hull: 'capsule', size: 17, turret: { length: 18, width: 5 }, locomotion: 'tracks' },
    },
    {
      id: 'lgn_coverMech',
      name: '엄폐 기갑병',
      description: '이동식 엄폐막을 펼치는 지원 기갑. 주변 150 안의 아군이 받는 피해를 20% 줄입니다 (여러 대가 있어도 겹치지 않음).',
      side: 'player',
      tags: ['mech', 'armored', 'support'],
      cost: { alloy: 130, ether: 15 },
      buildTime: 9,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: {
        maxHp: 535, armor: 6, moveSpeed: 46, attackDamage: 13, attackCooldown: 0.9, attackRange: 150, sightRange: 260,
      },
      projectile: { style: 'tracer', speed: 650, color: '#c9d6ff', trailLength: 12, splashRadius: 0 },
      visual: { hull: 'hexagon', size: 15, turret: { length: 10, width: 4 }, locomotion: 'legs' },
      aura: { id: 'lgn_coverField', radius: 150, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.2 }] },
    },
  ],
  skills: [
    {
      id: 'lgn_guardWall',
      name: '수호 방벽 전개',
      description: '지정 구역에 14초간 방벽을 세워 적의 공격을 막고, 안에 있는 아군이 받는 피해를 20% 줄입니다.',
      cooldown: 55,
      etherCost: 30,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [
        { kind: 'barrier', radius: 150, hp: 1000, duration: 14 },
        { kind: 'buff', radius: 150, duration: 14, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.2 }] },
      ],
      fx: { shake: 0.2, particles: 'energy', color: '#8ea8ff' },
      glyph: '⬡',
    },
    {
      id: 'lgn_ironBarrage',
      name: '철갑 융단 포격',
      description: '지정 구역에 무거운 철갑탄 9발을 차례로 떨어뜨립니다. 한 발 한 발이 크고 무겁습니다.',
      cooldown: 90,
      etherCost: 60,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 190 },
      effects: [{ kind: 'bombardment', shells: 9, interval: 0.4, spread: 190, shellRadius: 75, damagePerShell: 90 }],
      fx: { shake: 0.6, particles: 'smoke', color: '#a9bcff' },
      glyph: '✸',
    },
    {
      id: 'lgn_titanOverdrive',
      name: '거대 병기 과출력',
      description: '모든 중장갑 아군(바위성채·철갑 포격차 등)의 공격력을 30%, 공격 속도를 33% 높입니다. 12초 동안 이어집니다.',
      cooldown: 100,
      etherCost: 45,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [
        {
          kind: 'buff',
          duration: 12,
          modifiers: [
            { stat: 'attackDamage', op: 'mul', value: 0.3, filter: { tagsAny: ['heavy'] } },
            { stat: 'attackCooldown', op: 'mul', value: -0.25, filter: { tagsAny: ['heavy'] } },
          ],
        },
      ],
      fx: { shake: 0.3, flash: true, particles: 'sparks', color: '#c9d6ff' },
      glyph: '▲',
    },
  ],
  deputy: {
    passive: {
      id: 'lgn_deputyShieldLine',
      name: '방패 대열',
      description: '모든 아군이 받는 피해가 6% 줄어듭니다.',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.06 }],
    },
    // 부관용은 별도 id (같은 id 를 두 번 쓰면 레지스트리 중복 검사에 걸리고, 수치도 부관용으로 낮춘다)
    skill: {
      id: 'lgn_deputyGuardWall',
      name: '수호 방벽 전개',
      description: '지정 구역에 10초간 방벽을 세워 적의 공격을 막습니다.',
      cooldown: 60,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'barrier', radius: 120, hp: 700, duration: 10 }],
      fx: { shake: 0.15, particles: 'energy', color: '#8ea8ff' },
      glyph: '⬡',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_citadelPlating',
      name: '성채 복합 장갑',
      description: '중장갑 아군의 최대 체력이 랭크마다 12% 늘어납니다. (로건 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 10 }, { alloy: 260, ether: 25 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.12, filter: { side: 'player', tagsAny: ['heavy'] } }],
      glyph: '⬢',
    },
  ],
  levels: [
    {
      level: 1,
      perks: [
        { type: 'unlockUnit', unitId: 'lgn_bulwarkGuard' },
        { type: 'unlockUnit', unitId: 'lgn_rockCitadel' },
        { type: 'unlockSkill', skillId: 'lgn_guardWall' },
      ],
    },
    {
      level: 2,
      perks: [
        { type: 'unlockUnit', unitId: 'lgn_ironHowitzer' },
        { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 30 }, label: '시작 자재 +30' },
      ],
    },
    {
      level: 3,
      perks: [
        { type: 'unlockUnit', unitId: 'lgn_coverMech' },
        { type: 'unlockSkill', skillId: 'lgn_ironBarrage' },
      ],
    },
    {
      level: 4,
      perks: [
        { type: 'unlockSkill', skillId: 'lgn_titanOverdrive' },
        { type: 'skillTweak', skillId: 'lgn_guardWall', effectScale: 1.2, label: '수호 방벽 내구도 +20%' },
      ],
    },
    {
      level: 5,
      perks: [
        { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.15, filter: { unitIds: ['lgn_rockCitadel'] } }, label: '바위성채 최대 체력 +15%' },
        { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      ],
    },
    {
      level: 6,
      perks: [
        { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { tagsAny: ['infantry'] } }, label: '보병 최대 체력 +10%' },
        { type: 'skillTweak', skillId: 'lgn_ironBarrage', cooldownMul: 0.85, label: '철갑 융단 포격 재사용 대기시간 -15%' },
      ],
    },
    {
      level: 7,
      perks: [
        { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.1, filter: { tagsAny: ['siege'] } }, label: '포격 병종 사거리 +10%' },
        { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['lgn_rockCitadel'] } }, label: '바위성채 생산 비용 -10%' },
      ],
    },
    {
      level: 8,
      perks: [
        { type: 'skillTweak', skillId: 'lgn_ironBarrage', effectScale: 1.25, label: '철갑 융단 포격 위력 +25%' },
        { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
      ],
    },
    {
      level: 9,
      perks: [
        { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 대기시간 -10%' },
        { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1 }, label: '모든 아군 장갑 +1' },
      ],
    },
    {
      level: 10,
      perks: [
        { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.2, filter: { unitIds: ['lgn_rockCitadel'] } }, label: '[극의] 바위성채 공격력 +20%' },
        { type: 'skillTweak', skillId: 'lgn_guardWall', cooldownMul: 0.75, effectScale: 1.3, label: '[극의] 수호 방벽 재사용 -25%, 내구도 +30%' },
        { type: 'skillTweak', skillId: 'lgn_titanOverdrive', cooldownMul: 0.75, label: '[극의] 거대 병기 과출력 재사용 -25%' },
      ],
    },
  ],
};

export default commander;
