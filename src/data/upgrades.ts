import type { BattleUpgradeDef, ResearchNodeDef, ProgressionDef } from '../engine/types';

/** 전투 중 구매하는 업그레이드 (미션 종료 시 초기화) */
export const commonBattleUpgrades: BattleUpgradeDef[] = [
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
  // ── 3.20 추가 ──
  {
    id: 'rs_lightDrive',
    name: '경량 구동계',
    description: '모든 아군의 이동 속도가 랭크마다 +3% 증가한다.',
    maxRank: 3,
    costPerRank: [55, 85, 125],
    modifiersPerRank: [{ stat: 'moveSpeed', op: 'mul', value: 0.03, filter: { side: 'player' } }],
  },
  {
    id: 'rs_assemblyLine',
    name: '조립 라인 자동화',
    description: '병력 생산 시간이 랭크마다 4% 줄어든다.',
    maxRank: 3,
    costPerRank: [60, 95, 140],
    modifiersPerRank: [{ stat: 'buildTime', op: 'mul', value: -0.04 }],
  },
  {
    id: 'rs_standardParts',
    name: '표준 부품 규격',
    description: '병력 생산 비용이 랭크마다 3% 줄어든다. (채굴 효율 개선 2랭크 필요)',
    maxRank: 3,
    costPerRank: [70, 110, 160],
    modifiersPerRank: [{ stat: 'unitCost', op: 'mul', value: -0.03 }],
    requires: [{ nodeId: 'rs_miningEfficiency', rank: 2 }],
  },
  {
    id: 'rs_compositeArmor',
    name: '복합 장갑판',
    description: '차량·기갑 병력의 장갑이 랭크마다 +1 증가한다. (강화 외골격 2랭크 필요)',
    maxRank: 2,
    costPerRank: [90, 140],
    modifiersPerRank: [{ stat: 'armor', op: 'add', value: 1, filter: { side: 'player', tagsAny: ['vehicle', 'mech'] } }],
    requires: [{ nodeId: 'rs_hullPlating', rank: 2 }],
  },
  {
    id: 'rs_nanoRepair',
    name: '현장 정비 나노봇',
    description: '모든 아군이 초당 최대 체력의 0.2%씩 스스로 회복한다(랭크마다). (강화 외골격 3랭크 필요)',
    maxRank: 2,
    costPerRank: [110, 170],
    modifiersPerRank: [{ stat: 'regen', op: 'add', value: 0.002, filter: { side: 'player' } }],
    requires: [{ nodeId: 'rs_hullPlating', rank: 3 }],
  },
];

/** 사령관 레벨업 표 — 레벨 10까지 약 26~27회 클리어(미션당 300 EXP 기준) */
export const progression: ProgressionDef = {
  maxCommanderLevel: 10,
  expToReachLevel: [0, 0, 250, 650, 1200, 1900, 2750, 3750, 4950, 6350, 7950],
};
