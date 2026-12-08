import type { BattleUpgradeDef, ResearchNodeDef, ProgressionDef } from '../engine/types';

/** 전투 중 구매하는 업그레이드 (미션 종료 시 초기화) */
export const battleUpgrades: BattleUpgradeDef[] = [
  {
    id: 'bu_miningExpansion',
    name: '채굴기 증설',
    description: '합금 수급량이 랭크마다 +15% 증가한다.',
    maxRank: 3,
    costPerRank: [{ alloy: 100, ether: 0 }, { alloy: 180, ether: 0 }, { alloy: 280, ether: 10 }],
    researchTime: 8,
    modifiersPerRank: [{ stat: 'alloyIncome', op: 'mul', value: 0.15 }],
    glyph: '⛏',
  },
  {
    id: 'bu_infantryArmor',
    name: '보병 장갑',
    description: '보병 유닛의 체력이 랭크마다 +15% 증가한다.',
    maxRank: 2,
    costPerRank: [{ alloy: 120, ether: 0 }, { alloy: 220, ether: 10 }],
    researchTime: 10,
    modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.15, filter: { side: 'player', tagsAny: ['infantry', 'dropTroop'] } }],
    glyph: '🛡',
  },
  {
    id: 'bu_vehicleArmor',
    name: '차량 장갑',
    description: '차량 유닛의 체력이 랭크마다 +15%, 장갑이 +1 증가한다.',
    maxRank: 2,
    costPerRank: [{ alloy: 150, ether: 0 }, { alloy: 260, ether: 15 }],
    researchTime: 10,
    modifiersPerRank: [
      { stat: 'maxHp', op: 'mul', value: 0.15, filter: { side: 'player', tagsAny: ['vehicle', 'mech'] } },
      { stat: 'armor', op: 'add', value: 1, filter: { side: 'player', tagsAny: ['vehicle', 'mech'] } },
    ],
    glyph: '⚙',
  },
  {
    id: 'bu_weaponTuning',
    name: '무기 개량',
    description: '모든 아군 유닛의 공격력이 랭크마다 +10% 증가한다.',
    maxRank: 3,
    costPerRank: [{ alloy: 140, ether: 5 }, { alloy: 240, ether: 15 }, { alloy: 360, ether: 30 }],
    researchTime: 12,
    modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: { side: 'player' } }],
    glyph: '✦',
  },
  {
    id: 'bu_dropAcceleration',
    name: '강하 부대 생산 가속',
    description: '강하 부대의 생산 시간이 랭크마다 15% 단축된다. (발키리-07 전용)',
    commanderId: 'valkyrie07',
    maxRank: 2,
    costPerRank: [{ alloy: 130, ether: 5 }, { alloy: 230, ether: 15 }],
    researchTime: 8,
    modifiersPerRank: [{ stat: 'buildTime', op: 'mul', value: -0.15, filter: { side: 'player', tagsAny: ['dropTroop'] } }],
    glyph: '⇩',
  },
  {
    id: 'bu_siegeWarhead',
    name: '공성 탄두',
    description: '공성 유닛의 구조물 대상 피해가 랭크마다 +25% 증가한다. (아이언클레드 전용)',
    commanderId: 'ironclad',
    maxRank: 2,
    costPerRank: [{ alloy: 160, ether: 10 }, { alloy: 280, ether: 25 }],
    researchTime: 12,
    modifiersPerRank: [{ stat: 'siegeDamage', op: 'mul', value: 0.25, filter: { side: 'player', tagsAny: ['siege'] } }],
    glyph: '☄',
  },
];

/** 계정 공용 궤도 연구 (개척 데이터 소모, 영구) */
export const researchNodes: ResearchNodeDef[] = [
  {
    id: 'rs_startAlloy',
    name: '시작 합금 비축',
    description: '전투 시작 합금이 랭크마다 +25 증가한다.',
    maxRank: 3,
    costPerRank: [30, 50, 80],
    modifiersPerRank: [{ stat: 'startAlloy', op: 'add', value: 25 }],
  },
  {
    id: 'rs_startEther',
    name: '시작 에테르 비축',
    description: '전투 시작 에테르가 랭크마다 +10 증가한다.',
    maxRank: 3,
    costPerRank: [40, 60, 90],
    modifiersPerRank: [{ stat: 'startEther', op: 'add', value: 10 }],
  },
  {
    id: 'rs_firepower',
    name: '전술 화력 교본',
    description: '모든 아군의 공격력이 랭크마다 +4% 증가한다.',
    maxRank: 4,
    costPerRank: [50, 80, 120, 170],
    modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.04, filter: { side: 'player' } }],
  },
  {
    id: 'rs_hullPlating',
    name: '강화 외골격',
    description: '모든 아군의 체력이 랭크마다 +4% 증가한다.',
    maxRank: 4,
    costPerRank: [50, 80, 120, 170],
    modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.04, filter: { side: 'player' } }],
  },
  {
    id: 'rs_skillCooldown',
    name: '궤도 통신 최적화',
    description: '스킬 재사용 대기시간이 랭크마다 3% 감소한다.',
    maxRank: 3,
    costPerRank: [60, 100, 150],
    modifiersPerRank: [{ stat: 'skillCooldown', op: 'mul', value: -0.03 }],
  },
  {
    id: 'rs_miningEfficiency',
    name: '채굴 효율 개선',
    description: '합금 수급량이 랭크마다 +5% 증가한다.',
    maxRank: 3,
    costPerRank: [45, 75, 110],
    modifiersPerRank: [{ stat: 'alloyIncome', op: 'mul', value: 0.05 }],
  },
  {
    id: 'rs_etherSupply',
    name: '에테르 수급망',
    description: '에테르 수급량이 랭크마다 +8% 증가한다.',
    maxRank: 3,
    costPerRank: [45, 75, 110],
    modifiersPerRank: [{ stat: 'etherIncome', op: 'mul', value: 0.08 }],
  },
  {
    id: 'rs_overclockCore',
    name: '오버클럭 코어',
    description: '스킬의 에테르 소모가 랭크마다 6% 감소한다. (전술 화력 교본 2랭크, 궤도 통신 최적화 1랭크 필요)',
    maxRank: 2,
    costPerRank: [120, 190],
    modifiersPerRank: [{ stat: 'skillEtherCost', op: 'mul', value: -0.06 }],
    requires: [
      { nodeId: 'rs_firepower', rank: 2 },
      { nodeId: 'rs_skillCooldown', rank: 1 },
    ],
  },
];

/** 사령관 레벨업 표 — 레벨 10까지 약 26~27회 클리어(미션당 300 EXP 기준) */
export const progression: ProgressionDef = {
  maxCommanderLevel: 10,
  expToReachLevel: [0, 0, 250, 650, 1200, 1900, 2750, 3750, 4950, 6350, 7950],
};
