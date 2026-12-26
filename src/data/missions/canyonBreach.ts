import type { MissionDef } from '../../engine/types';

/** 작전 3: 공격전. 전초 기지 두 곳 → 관문 중계탑 → 본진 코어 */
const mission: MissionDef = {
  id: 'canyonBreach',
  name: '협곡 돌파',
  briefing:
    '잔해 군단이 협곡 입구에 전초 기지 두 곳을 세우고 길을 막았다. 북쪽과 남쪽 전초 기지를 부수고, 협곡 한가운데의 관문 중계탑을 차지한 뒤, 동쪽 끝 본진 코어를 파괴하라. 방벽 전투체 근처의 적은 잘 쓰러지지 않으니 방벽부터 노릴 것.',
  order: 3,
  recommendedLevel: 4,
  startResources: { alloy: 200, ether: 60 },
  baseAlloyPerSecond: 5.5,
  map: {
    width: 2800,
    height: 1400,
    terrain: {
      contourSeed: 3303,
      biome: 'canyon',
      blockers: [
        // 협곡 벽: 가운데 통로를 남기고 위·아래를 막는다
        [{ x: 1150, y: 0 }, { x: 1550, y: 0 }, { x: 1500, y: 380 }, { x: 1200, y: 420 }],
        [{ x: 1180, y: 1000 }, { x: 1480, y: 960 }, { x: 1560, y: 1400 }, { x: 1140, y: 1400 }],
        [{ x: 2000, y: 560 }, { x: 2120, y: 600 }, { x: 2100, y: 760 }, { x: 1990, y: 730 }],
        [{ x: 640, y: 640 }, { x: 760, y: 660 }, { x: 750, y: 760 }, { x: 630, y: 740 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 200, y: 700 }, radius: 90, label: '아군 기지', hp: 3200, turret: { damage: 24, cooldown: 0.9, range: 230 } },
      { id: 'relic_turretControl', kind: 'relic', relic: 'turretControl', pos: { x: 1300, y: 700 }, radius: 75, label: '자동 포탑 제어소', captureTime: 12 },
      { id: 'outpostN', kind: 'core', look: 'fort', pos: { x: 950, y: 330 }, radius: 80, label: '북쪽 전초 기지', hp: 2400,
        garrison: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 4 }, { unitId: 'en_lancer', count: 1 }] },
      { id: 'outpostS', kind: 'core', look: 'fort', pos: { x: 950, y: 1080 }, radius: 80, label: '남쪽 전초 기지', hp: 2400,
        garrison: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 3 }, { unitId: 'en_mender', count: 1 }] },
      { id: 'gate', kind: 'relay', pos: { x: 1600, y: 700 }, radius: 90, label: '관문 중계탑', captureTime: 18,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_infantry', count: 4 }, { unitId: 'en_mender', count: 1 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 520, y: 330 }, radius: 60, label: '서쪽 광맥', captureTime: 6, alloyPerSecond: 1.5 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 520, y: 1080 }, radius: 60, label: '서쪽 에테르', captureTime: 6, etherPerSecond: 1 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1900, y: 300 }, radius: 60, label: '동쪽 광맥', captureTime: 8, alloyPerSecond: 2.5 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1900, y: 1100 }, radius: 60, label: '동쪽 에테르', captureTime: 8, etherPerSecond: 1.5 },
      { id: 'enemyCore', kind: 'core', look: 'fort', pos: { x: 2600, y: 700 }, radius: 110, label: '본진 코어', hp: 7000,
        garrison: [{ unitId: 'en_bulwark', count: 2 }, { unitId: 'en_crusher', count: 2 }, { unitId: 'en_lancer', count: 2 }] },
      { id: 'spNE', kind: 'spawn', pos: { x: 2400, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spE', kind: 'spawn', pos: { x: 2760, y: 700 }, radius: 50, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2400, y: 1320 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 700, y: 40 }, radius: 50, direction: 'north' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'killN', type: 'destroy', pointId: 'outpostN', label: '북쪽 전초 기지 파괴' },
    { id: 'killS', type: 'destroy', pointId: 'outpostS', label: '남쪽 전초 기지 파괴' },
    { id: 'capGate', type: 'capture', pointId: 'gate', label: '관문 중계탑 점령' },
    { id: 'killCore', type: 'destroy', pointId: 'enemyCore', label: '본진 코어 파괴' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 사수하라' },
  ],
  waves: [
    { id: 'c01', label: '북측 정찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_swarmDrone', count: 6, spawnInterval: 0.6 }, { unitId: 'en_infantry', count: 2, spawnInterval: 1 }] },
    { id: 'c02', label: '협곡 방벽대', trigger: { type: 'time', at: 120 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 5, spawnInterval: 0.9 }] },
    { id: 'c03', label: '전초 기지 복수전', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 8 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_raider', count: 2, spawnInterval: 1.2 }, { unitId: 'en_swarmDrone', count: 6, spawnInterval: 0.5 }] },
    { id: 'c04', label: '저격 분대', trigger: { type: 'time', at: 240 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_bulwark', count: 1 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1.5 }, { unitId: 'en_infantry', count: 4, spawnInterval: 0.9 }] },
    { id: 'c05', label: '남측 반격', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 10 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_mender', count: 1 }, { unitId: 'en_infantry', count: 5, spawnInterval: 0.8 }] },
    { id: 'c06', label: '포격 지원', trigger: { type: 'time', at: 360 }, spawnPointId: 'spE', targetPointId: 'gate', warningLead: 18,
      groups: [{ unitId: 'en_artillery', count: 2, spawnInterval: 3 }, { unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 4, spawnInterval: 0.9 }] },
    { id: 'c07', label: '관문 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capGate', delay: 12 }, spawnPointId: 'spNE', targetPointId: 'gate', warningLead: 20,
      groups: [{ unitId: 'en_bulwark', count: 2, spawnInterval: 2 }, { unitId: 'en_crusher', count: 1 }, { unitId: 'en_mender', count: 2, spawnInterval: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.7 }] },
    { id: 'c08', label: '남측 협공', trigger: { type: 'afterObjective', objectiveId: 'capGate', delay: 30 }, spawnPointId: 'spSE', targetPointId: 'gate', warningLead: 20,
      groups: [{ unitId: 'en_raider', count: 3, spawnInterval: 1 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1.5 }] },
    { id: 'c09', label: '본진 최후 방어', trigger: { type: 'afterObjective', objectiveId: 'capGate', delay: 60 }, spawnPointId: 'spE', targetPointId: 'gate', warningLead: 20,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 3 }, { unitId: 'en_bulwark', count: 2, spawnInterval: 2 }, { unitId: 'en_artillery', count: 1 }, { unitId: 'en_swarmDrone', count: 8, spawnInterval: 0.4 }] },
  ],
  bonusObjectives: [
    { id: 'bCanyonNodes', type: 'holdPoints', pointIds: ['alloyE', 'etherE'], label: '동쪽 광맥·에테르 동시 확보', reward: { commanderExp: 100, frontierData: 15 } },
    { id: 'bCanyonKills', type: 'kills', count: 55, label: '적 55기 처치', reward: { commanderExp: 120, frontierData: 18 } },
    { id: 'bCanyonFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 130, frontierData: 20 } },
  ],
  rewards: {
    commanderExp: 530,
    frontierData: 70,
    firstClearBonus: { commanderExp: 280, frontierData: 50 },
  },
};

export default mission;
