import type { MissionDef } from '../../engine/types';

/** 작전 4: 방어전. 사방에서 조여 오는 포위망을 버티고, 통신탑을 되찾아 마지막 공세(거대 파성기)를 막는다 */
const mission: MissionDef = {
  id: 'siegeRing',
  name: '포위망 사수',
  briefing:
    '개척 본부가 사방에서 포위당했다. 1차 공세를 버틴 뒤, 북동쪽 통신탑을 되찾아 증원 신호를 보내라. 신호를 보내면 잔해 군단이 거대 파성기 「붕괴」를 앞세워 마지막 공세를 건다. 끝까지 본부를 지켜라.',
  order: 4,
  recommendedLevel: 6,
  startResources: { alloy: 260, ether: 80 },
  baseAlloyPerSecond: 6,
  map: {
    width: 2400,
    height: 1500,
    terrain: {
      contourSeed: 4404,
      biome: 'dust',
      blockers: [
        [{ x: 700, y: 380 }, { x: 860, y: 400 }, { x: 840, y: 520 }, { x: 690, y: 500 }],
        [{ x: 1540, y: 980 }, { x: 1700, y: 1000 }, { x: 1690, y: 1120 }, { x: 1530, y: 1100 }],
        [{ x: 1550, y: 360 }, { x: 1660, y: 330 }, { x: 1700, y: 460 }, { x: 1580, y: 480 }],
        [{ x: 680, y: 1000 }, { x: 820, y: 1010 }, { x: 800, y: 1130 }, { x: 670, y: 1110 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 1200, y: 750 }, radius: 100, label: '개척 본부', hp: 5000, turret: { damage: 26, cooldown: 0.8, range: 250 } },
      { id: 'relayNE', kind: 'relay', pos: { x: 1950, y: 330 }, radius: 85, label: '통신탑', captureTime: 16,
        garrison: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_lancer', count: 2 }, { unitId: 'en_infantry', count: 4 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 650, y: 750 }, radius: 60, label: '서쪽 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1750, y: 750 }, radius: 60, label: '동쪽 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherN', kind: 'etherNode', pos: { x: 1200, y: 300 }, radius: 60, label: '북쪽 에테르', captureTime: 7, etherPerSecond: 1.2 },
      { id: 'etherS', kind: 'etherNode', pos: { x: 1200, y: 1200 }, radius: 60, label: '남쪽 에테르', captureTime: 7, etherPerSecond: 1.2 },
      { id: 'spN', kind: 'spawn', pos: { x: 1200, y: 40 }, radius: 50, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 2360, y: 750 }, radius: 50, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 1200, y: 1460 }, radius: 50, direction: 'south' },
      { id: 'spW', kind: 'spawn', pos: { x: 40, y: 750 }, radius: 50, direction: 'west' },
      { id: 'spNW', kind: 'spawn', pos: { x: 150, y: 120 }, radius: 50, direction: 'northWest' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2250, y: 1380 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'hold1', type: 'holdOut', duration: 150, label: '1차 포위 공세 버티기' },
    { id: 'capRelay', type: 'capture', pointId: 'relayNE', label: '통신탑 되찾기' },
    { id: 'final', type: 'intercept', waveIds: ['s08', 's09', 's10', 's11'], maxLeaks: 99, label: '최종 공세 전멸 (거대 파성기 포함)' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '개척 본부를 사수하라' },
  ],
  waves: [
    { id: 's01', label: '서측 선봉', trigger: { type: 'time', at: 25 }, spawnPointId: 'spW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_infantry', count: 5, spawnInterval: 0.9 }, { unitId: 'en_swarmDrone', count: 4, spawnInterval: 0.6 }] },
    { id: 's02', label: '동측 선봉', trigger: { type: 'time', at: 60 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 5, spawnInterval: 0.9 }] },
    { id: 's03', label: '남북 협공', trigger: { type: 'time', at: 100 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_raider', count: 2, spawnInterval: 1 }, { unitId: 'en_swarmDrone', count: 6, spawnInterval: 0.5 }] },
    { id: 's04', label: '남측 중장갑', trigger: { type: 'time', at: 105 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_mender', count: 1 }, { unitId: 'en_infantry', count: 3, spawnInterval: 1 }] },
    { id: 's05', label: '북서 저격대', trigger: { type: 'time', at: 140 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_lancer', count: 3, spawnInterval: 1.4 }] },
    { id: 's06', label: '통신탑 수비대 출격', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 20 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_artillery', count: 1 }, { unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 5, spawnInterval: 0.8 }] },
    { id: 's07', label: '남동 기습', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 60 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_raider', count: 3, spawnInterval: 1 }, { unitId: 'en_swarmDrone', count: 8, spawnInterval: 0.4 }] },
    { id: 's08', label: '최종 공세: 서측', trigger: { type: 'afterObjective', objectiveId: 'capRelay', delay: 15 }, spawnPointId: 'spW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_bulwark', count: 2, spawnInterval: 2 }, { unitId: 'en_mender', count: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.7 }] },
    { id: 's09', label: '최종 공세: 북측 포격', trigger: { type: 'afterObjective', objectiveId: 'capRelay', delay: 45 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_artillery', count: 2, spawnInterval: 3 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1.5 }, { unitId: 'en_swarmDrone', count: 6, spawnInterval: 0.5 }] },
    { id: 's10', label: '거대 파성기 「붕괴」', trigger: { type: 'afterObjective', objectiveId: 'capRelay', delay: 80 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 25,
      groups: [{ unitId: 'en_juggernaut', count: 1 }, { unitId: 'en_mender', count: 2, spawnInterval: 1 }, { unitId: 'en_bulwark', count: 2, spawnInterval: 2 }] },
    { id: 's11', label: '최종 공세: 남측 잔당', trigger: { type: 'afterObjective', objectiveId: 'capRelay', delay: 120 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 3 }, { unitId: 'en_raider', count: 2, spawnInterval: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.7 }] },
  ],
  bonusObjectives: [
    { id: 'bRingBase', type: 'baseHpAbove', ratio: 0.6, label: '본부 내구도 60% 이상 지키며 승리', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bRingNodes', type: 'holdPoints', pointIds: ['alloyW', 'alloyE', 'etherN', 'etherS'], label: '광맥·에테르 4곳 동시 확보', reward: { commanderExp: 100, frontierData: 15 } },
    { id: 'bRingKills', type: 'kills', count: 50, label: '적 50기 처치', reward: { commanderExp: 100, frontierData: 16 } },
  ],
  rewards: {
    commanderExp: 630,
    frontierData: 90,
    firstClearBonus: { commanderExp: 350, frontierData: 60 },
  },
};

export default mission;
