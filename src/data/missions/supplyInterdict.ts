import type { MissionDef } from '../../engine/types';

const mission: MissionDef = {
  id: 'supplyInterdict',
  name: '열차/수송 궤도 방어',
  briefing:
    '잔해 군단의 보급 호송대가 동쪽에서 서쪽 출구를 향해 궤도를 따라 질주한다. 호송대를 요격해 보급선을 끊고, 마지막에 도착하는 철갑 군단열차를 파괴하라. 한편 측면 공세로부터 기지를 지켜야 한다.',
  order: 2,
  recommendedLevel: 3,
  startResources: { alloy: 150, ether: 50 },
  baseAlloyPerSecond: 5,
  map: {
    width: 2400,
    height: 1400,
    terrain: {
      contourSeed: 2207,
      biome: 'steppe',
      blockers: [
        [{ x: 1500, y: 780 }, { x: 1750, y: 820 }, { x: 1720, y: 1000 }, { x: 1480, y: 960 }],
        [{ x: 700, y: 180 }, { x: 900, y: 220 }, { x: 860, y: 380 }, { x: 680, y: 340 }],
        [{ x: 1000, y: 1000 }, { x: 1200, y: 1040 }, { x: 1170, y: 1220 }, { x: 980, y: 1180 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 300, y: 1050 }, radius: 90, label: '아군 기지', hp: 3500, turret: { damage: 22, cooldown: 0.9, range: 230 } },
      { id: 'ether1', kind: 'etherNode', pos: { x: 800, y: 1000 }, radius: 60, label: '에테르 노드 1', captureTime: 6, etherPerSecond: 1 },
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 350, y: 600 }, radius: 60, label: '합금 광맥 1', captureTime: 6, alloyPerSecond: 1.5 },
      { id: 'alloy2', kind: 'alloyNode', pos: { x: 1400, y: 1240 }, radius: 60, label: '합금 광맥 2', captureTime: 8, alloyPerSecond: 2.5 },
      { id: 'ether2', kind: 'etherNode', pos: { x: 1400, y: 300 }, radius: 60, label: '에테르 노드 2', captureTime: 8, etherPerSecond: 1.5 },
      // 궤도 경유점
      { id: 'railStart', kind: 'spawn', pos: { x: 2340, y: 300 }, radius: 50, label: '호송대 출발점', direction: 'east' },
      { id: 'railW1', kind: 'waypoint', pos: { x: 1900, y: 350 }, radius: 40 },
      { id: 'railW2', kind: 'waypoint', pos: { x: 1500, y: 600 }, radius: 40 },
      { id: 'railW3', kind: 'waypoint', pos: { x: 1100, y: 500 }, radius: 40 },
      { id: 'railW4', kind: 'waypoint', pos: { x: 700, y: 800 }, radius: 40 },
      { id: 'railExit', kind: 'waypoint', pos: { x: 60, y: 820 }, radius: 60, label: '궤도 출구' },
      // 방어선
      { id: 'defLineEast', kind: 'defenseLine', pos: { x: 1100, y: 620 }, radius: 140, label: '동부 요격선' },
      { id: 'defLineWest', kind: 'defenseLine', pos: { x: 550, y: 850 }, radius: 140, label: '서부 방어선' },
      // 측면 공세 출현점
      { id: 'spN', kind: 'spawn', pos: { x: 1300, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1700, y: 1340 }, radius: 50, direction: 'south' },
      { id: 'spE', kind: 'spawn', pos: { x: 2340, y: 1000 }, radius: 50, direction: 'east' },
    ],
    paths: [
      { id: 'railMain', points: ['railStart', 'railW1', 'railW2', 'railW3', 'railW4', 'railExit'] },
    ],
  },
  /*
   * 목표 설계: 1) 호송대 5편대 요격(누출 3회까지 허용) → 2) 보스 열차 요격(누출 0회).
   * 보스 웨이브는 1단계 완료 후 60초 뒤 출발하게 하여, 호송대 처리에 따라 타이밍이 자연스럽게 이어진다.
   */
  objectives: [
    { id: 'convoys', type: 'intercept', waveIds: ['c1', 'c2', 'c3', 'c4', 'c5'], maxLeaks: 8, label: '보급 호송대 요격 (통과 8대까지)' },
    { id: 'bossTrain', type: 'intercept', waveIds: ['bossTrainWave'], maxLeaks: 2, label: '철갑 군단열차 파괴 (통과 2회까지)' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 사수하라' },
  ],
  waves: [
    // 호송대 (궤도 이동)
    { id: 'c1', label: '호송대 제1편대', trigger: { type: 'time', at: 45 }, spawnPointId: 'railStart', pathId: 'railMain', pathSpeed: 30, warningLead: 15,
      groups: [{ unitId: 'en_escortCar', count: 1, spawnInterval: 1.5 }, { unitId: 'en_cargoCar', count: 3, spawnInterval: 1.35 }] },
    { id: 'c2', label: '호송대 제2편대', trigger: { type: 'time', at: 85 }, spawnPointId: 'railStart', pathId: 'railMain', pathSpeed: 30, warningLead: 15,
      groups: [{ unitId: 'en_escortCar', count: 1, spawnInterval: 1.5 }, { unitId: 'en_cargoCar', count: 4, spawnInterval: 1.35 }] },
    { id: 'c3', label: '호송대 제3편대', trigger: { type: 'time', at: 160 }, spawnPointId: 'railStart', pathId: 'railMain', pathSpeed: 30, warningLead: 15,
      groups: [{ unitId: 'en_escortCar', count: 1, spawnInterval: 1.5 }, { unitId: 'en_cargoCar', count: 5, spawnInterval: 1.35 }] },
    { id: 'c4', label: '호송대 제4편대', trigger: { type: 'time', at: 245 }, spawnPointId: 'railStart', pathId: 'railMain', pathSpeed: 30, warningLead: 18,
      groups: [{ unitId: 'en_escortCar', count: 1, spawnInterval: 1.5 }, { unitId: 'en_cargoCar', count: 5, spawnInterval: 1.35 }, { unitId: 'en_escortCar', count: 1 }] },
    { id: 'c5', label: '호송대 제5편대 (중호위)', trigger: { type: 'time', at: 335 }, spawnPointId: 'railStart', pathId: 'railMain', pathSpeed: 30, warningLead: 20,
      groups: [{ unitId: 'en_escortCar', count: 1, spawnInterval: 1.5 }, { unitId: 'en_cargoCar', count: 6, spawnInterval: 1.35 }, { unitId: 'en_escortCar', count: 1 }] },
    // 측면 공세 (기지 진격)
    { id: 'a1', label: '북측 정찰 공세', trigger: { type: 'time', at: 60 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_swarmDrone', count: 5, spawnInterval: 0.7 }, { unitId: 'en_infantry', count: 3, spawnInterval: 1.2 }] },
    { id: 'a2', label: '남측 보병 공세', trigger: { type: 'time', at: 120 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_infantry', count: 6, spawnInterval: 1 }] },
    { id: 'a3', label: '동측 중장갑 공세', trigger: { type: 'time', at: 195 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_infantry', count: 4, spawnInterval: 1 }] },
    { id: 'a4', label: '북측 포격 공세', trigger: { type: 'time', at: 270 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_artillery', count: 2, spawnInterval: 3 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.9 }] },
    { id: 'a5', label: '남측 기동 공세', trigger: { type: 'time', at: 345 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_raider', count: 3, spawnInterval: 1.2 }, { unitId: 'en_swarmDrone', count: 8, spawnInterval: 0.5 }] },
    { id: 'a6', label: '동측 파쇄 공세', trigger: { type: 'time', at: 410 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 3 }, { unitId: 'en_artillery', count: 1 }] },
    { id: 'a7', label: '열차 호응 북측 공세', trigger: { type: 'afterObjective', objectiveId: 'convoys', delay: 25 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 3 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.8 }] },
    { id: 'a8', label: '열차 호응 남측 공세', trigger: { type: 'afterObjective', objectiveId: 'convoys', delay: 75 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_swarmDrone', count: 10, spawnInterval: 0.5 }, { unitId: 'en_raider', count: 3, spawnInterval: 1.2 }, { unitId: 'en_artillery', count: 2, spawnInterval: 3 }] },
    // 보스
    // 호위 객차는 보스 통과 횟수에 집계되지 않도록 별도 웨이브로 분리 (보스 바로 뒤에 붙어 달린다)
    { id: 'bossEscort', label: '군단열차 호위 객차', pathSpeed: 26, trigger: { type: 'afterObjective', objectiveId: 'convoys', delay: 63.5 }, spawnPointId: 'railStart', pathId: 'railMain', warningLead: 20,
      groups: [{ unitId: 'en_escortCar', count: 2, spawnInterval: 1.8 }] },
    // 보스는 선로 끝에 닿으면 통과 1회 집계 후 남은 체력 그대로 재진입 → 3번째 통과 시 패배
    { id: 'bossTrainWave', label: '철갑 군단열차 「유령 급행」', trigger: { type: 'afterObjective', objectiveId: 'convoys', delay: 60 }, spawnPointId: 'railStart', pathId: 'railMain', warningLead: 20,
      onPathEnd: 'restart', pathSpeed: 26,
      groups: [{ unitId: 'en_bossTrain', count: 1 }] },
  ],
  bonusObjectives: [
    { id: 'bConvoyClean', type: 'noLeaks', objectiveId: 'convoys', label: '호송대를 한 대도 통과시키지 않기', reward: { commanderExp: 80, frontierData: 15 } },
    { id: 'bSupplyNodes', type: 'holdPoints', pointIds: ['ether1', 'ether2'], label: '에테르 노드 2곳 동시 확보', reward: { commanderExp: 60, frontierData: 10 } },
    { id: 'bSupplyKills', type: 'kills', count: 120, label: '적 120기 처치', reward: { commanderExp: 60, frontierData: 10 } },
  ],
  rewards: {
    commanderExp: 360,
    frontierData: 55,
    firstClearBonus: { commanderExp: 200, frontierData: 40 },
  },
};

export default mission;
