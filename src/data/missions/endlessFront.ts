import type { MissionDef } from '../../engine/types';

/**
 * 끝없는 전선 — 테스트·연습용 무한 방어 모드.
 * 기지가 맵 중앙에 있고 8방향에서 웨이브가 일정 간격으로 온다. 기지가 파괴되거나 작전을 종료하면 끝.
 * 보상은 막은(전멸시킨) 웨이브 수에 비례. 시간당 보상은 일반 미션의 약 70% 로 맞춘다
 * (미션: 약 30 EXP/분 → 여기: 약 1.5 웨이브/분 × 14 = 21 EXP/분).
 */
const mission: MissionDef = {
  id: 'endlessFront',
  name: '끝없는 전선',
  mode: 'endless',
  briefing:
    '궤도 전진 기지를 끝까지 사수하라. 잔해 군단이 사방에서 점점 거세게 밀려온다. 막아 낸 공세가 많을수록 보상이 커진다.',
  order: 0,
  recommendedLevel: 1,
  startResources: { alloy: 200, ether: 50 },
  baseAlloyPerSecond: 5,
  baseEtherPerSecond: 0.4,
  map: {
    width: 2400,
    height: 1400,
    terrain: {
      contourSeed: 7703,
      biome: 'volcano',
      // 기지 주변에 엄폐용 바위 4개 (사방이 뚫려 있도록 대각선 배치)
      blockers: [
        [{ x: 820, y: 360 }, { x: 960, y: 330 }, { x: 990, y: 450 }, { x: 860, y: 480 }],
        [{ x: 1420, y: 330 }, { x: 1560, y: 360 }, { x: 1540, y: 480 }, { x: 1410, y: 450 }],
        [{ x: 840, y: 930 }, { x: 980, y: 950 }, { x: 960, y: 1070 }, { x: 820, y: 1040 }],
        [{ x: 1430, y: 950 }, { x: 1570, y: 930 }, { x: 1590, y: 1050 }, { x: 1450, y: 1070 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 1200, y: 700 }, radius: 95, label: '전진 기지', hp: 4000, turret: { damage: 22, cooldown: 0.9, range: 230 } },
      { id: 'relic_extractor', kind: 'relic', relic: 'extractor', pos: { x: 660, y: 260 }, radius: 75, label: '고대 에테르 추출기', captureTime: 12 },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 1740, y: 260 }, radius: 75, label: '궤도 레이더', captureTime: 12 },
      { id: 'relic_turretControl', kind: 'relic', relic: 'turretControl', pos: { x: 1740, y: 1140 }, radius: 75, label: '자동 포탑 제어소', captureTime: 12 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 640, y: 700 }, radius: 60, label: '에테르 노드 서', captureTime: 6, etherPerSecond: 1 },
      { id: 'alloyN', kind: 'alloyNode', pos: { x: 1200, y: 330 }, radius: 60, label: '자재 광맥 북', captureTime: 6, alloyPerSecond: 1.5 },
      { id: 'alloyS', kind: 'alloyNode', pos: { x: 1200, y: 1070 }, radius: 60, label: '자재 광맥 남', captureTime: 6, alloyPerSecond: 1.5 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1760, y: 700 }, radius: 60, label: '에테르 노드 동', captureTime: 6, etherPerSecond: 1 },
      { id: 'spN', kind: 'spawn', pos: { x: 1200, y: 50 }, radius: 50, direction: 'north' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2300, y: 90 }, radius: 50, direction: 'northEast' },
      { id: 'spE', kind: 'spawn', pos: { x: 2350, y: 700 }, radius: 50, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2300, y: 1310 }, radius: 50, direction: 'southEast' },
      { id: 'spS', kind: 'spawn', pos: { x: 1200, y: 1350 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 100, y: 1310 }, radius: 50, direction: 'southWest' },
      { id: 'spW', kind: 'spawn', pos: { x: 50, y: 700 }, radius: 50, direction: 'west' },
      { id: 'spNW', kind: 'spawn', pos: { x: 100, y: 90 }, radius: 50, direction: 'northWest' },
    ],
    paths: [],
  },
  objectives: [],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '전진 기지를 사수하라' }],
  waves: [],
  endless: {
    firstWaveAt: 30,
    interval: 40,
    intervalDecay: 0.6,
    intervalMin: 25,
    warningLead: 15,
    spawnPointIds: ['spN', 'spNE', 'spE', 'spSE', 'spS', 'spSW', 'spW', 'spNW'],
    targetPointId: 'playerBase',
    budgetStart: 8,
    budgetGrowth: 1.12,
    pool: [
      { unitId: 'en_swarmDrone', threat: 1, fromWave: 1 },
      { unitId: 'en_infantry', threat: 2, fromWave: 1 },
      { unitId: 'en_raider', threat: 4, fromWave: 3 },
      { unitId: 'en_artillery', threat: 6, fromWave: 5 },
      { unitId: 'en_crusher', threat: 8, fromWave: 6 },
      { unitId: 'en_escortCar', threat: 10, fromWave: 12 },
    ],
    eliteEvery: 10,
    eliteBudgetMul: 1.6,
    rewardPerWave: { commanderExp: 20, frontierData: 2 },
    milestoneEvery: 10,
    milestoneBonus: { commanderExp: 80, frontierData: 10 },
  },
  bonusObjectives: [
    { id: 'bEndlessNodes', type: 'holdPoints', pointIds: ['etherW', 'etherE'], label: '에테르 노드 2곳 동시 확보', reward: { commanderExp: 40, frontierData: 6 } },
    { id: 'bEndlessKills', type: 'kills', count: 100, label: '적 100기 처치', reward: { commanderExp: 60, frontierData: 10 } },
  ],
  rewards: { commanderExp: 0, frontierData: 0 },
};

export default mission;
