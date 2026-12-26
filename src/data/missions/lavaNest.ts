import type { MissionDef } from '../../engine/types';

/** 5장 둘째 작전 (4.17): 화산 밑 둥지. 군체와 허기 무리가 한데 섞였다. 열 통로를 잡고 버틴 뒤 둥지를 태운다 */
const mission: MissionDef = {
  id: 'lavaNest',
  name: '용암 밑 둥지',
  chapter: 5,
  /** (4.21.1) 뒤 장일수록 어렵게: 연구 없이 봇 승률 60~85%, 연구를 다 하면 거의 이김 */
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '증폭탑 아래 화산 속에 둥지가 있다. 결정 군체와 허기 무리가 함께 산다. 서로 먹지도 않고, 같은 신호에 맞춰 움직인다. 용암 통로를 잡아 열을 끌어 올리는 동안 버틴 다음, 둥지 심장을 태워라. 무리는 모였다가 한꺼번에 덮친다. 경보가 울리면 병력을 한데 모아 맞받아라.',
  order: 17,
  recommendedLevel: 10,
  startResources: { alloy: 360, ether: 130 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2800,
    height: 1600,
    terrain: {
      contourSeed: 8282,
      biome: 'volcano',
      blockers: [
        [{ x: 1000, y: 150 }, { x: 1180, y: 130 }, { x: 1200, y: 480 }, { x: 1020, y: 500 }],
        [{ x: 1000, y: 1100 }, { x: 1180, y: 1080 }, { x: 1200, y: 1450 }, { x: 1020, y: 1470 }],
        [{ x: 2000, y: 650 }, { x: 2150, y: 630 }, { x: 2170, y: 950 }, { x: 2020, y: 970 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 800 }, radius: 100, label: '화구 가장자리 기지', hp: 5600, turret: { damage: 34, cooldown: 0.8, range: 250 } },
      { id: 'relic_turretControl', kind: 'relic', relic: 'turretControl', pos: { x: 1350, y: 1180 }, radius: 75, label: '자동 포탑 제어소', captureTime: 12 },
      { id: 'duct', kind: 'relay', post: 'tunnel', pos: { x: 1500, y: 800 }, radius: 95, label: '용암 통로', captureTime: 16,
        garrison: [{ unitId: 'en_carapace', count: 1 }, { unitId: 'en_maw', count: 1 }, { unitId: 'en_spitter', count: 3 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'heart', kind: 'core', look: 'hive', pos: { x: 2500, y: 800 }, radius: 100, label: '둥지 심장', hp: 9000,
        garrison: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_carapace', count: 1 }, { unitId: 'en_spitter', count: 3 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 340 }, radius: 60, label: '검은 유리 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1260 }, radius: 60, label: '유황 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'etherN', kind: 'etherNode', pos: { x: 1600, y: 300 }, radius: 60, label: '용암굴 에테르', captureTime: 9, etherPerSecond: 1.8 },
      { id: 'alloyS', kind: 'alloyNode', pos: { x: 1600, y: 1300 }, radius: 60, label: '용암굴 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'spNE', kind: 'spawn', pos: { x: 2700, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spE', kind: 'spawn', pos: { x: 2740, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2700, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capDuct', type: 'capture', pointId: 'duct', label: '용암 통로 잡기' },
    { id: 'heat', type: 'holdOut', duration: 180, label: '열을 끌어 올리는 동안 통로 지키기' },
    { id: 'burn', type: 'destroy', pointId: 'heart', label: '둥지 심장 태우기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '화구 가장자리 기지를 지켜라' },
  ],
  waves: [
    { id: 'n01', label: '섞인 무리', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_mite', count: 10, spawnInterval: 0.3 }, { unitId: 'en_leech', count: 6, spawnInterval: 0.3 }] },
    { id: 'n02', label: '날개 습격', trigger: { type: 'time', at: 140 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_wraith', count: 5, spawnInterval: 0.6 }, { unitId: 'en_siphon', count: 2, spawnInterval: 1 }] },
    { id: 'n03', label: '통로를 되찾는 무리', trigger: { type: 'afterObjective', objectiveId: 'capDuct', delay: 15 }, spawnPointId: 'spE', targetPointId: 'duct', warningLead: 15, tactic: 'muster',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_spitter', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'n04', label: '갑각 행렬', trigger: { type: 'afterObjective', objectiveId: 'capDuct', delay: 75 }, spawnPointId: 'spSE', targetPointId: 'duct', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 2 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }] },
    { id: 'n05', label: '굶주린 날개', trigger: { type: 'afterObjective', objectiveId: 'capDuct', delay: 120 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_wraith', count: 6, spawnInterval: 0.6 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }] },
    { id: 'n06', label: '둥지가 쏟아낸다', trigger: { type: 'afterObjective', objectiveId: 'capDuct', delay: 160 }, spawnPointId: 'spE', targetPointId: 'duct', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_carapace', count: 1 }, { unitId: 'en_spitter', count: 4, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'n07', label: '심장을 지키는 무리', trigger: { type: 'afterObjective', objectiveId: 'heat', delay: 40 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '룩', text: '군체와 허기 무리가 한 둥지에서… 서로 안 싸웁니다. 같은 박자로 움직여요.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capDuct', delay: 2 }, who: '하나', text: '통로 확보! 열을 끌어 올리는 데 3분이요. 저 너머에서 무리가 모이고 있어요. 한꺼번에 올 거예요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'heat', delay: 3 }, who: '벡스', text: '열이 찼습니다. 둥지 심장까지 밀고 들어가요!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '증폭탑 밑의 열원을 찾았습니다. 화산 속 둥지입니다.' },
      { who: '하나', text: '둥지에서 나오는 신호가 하늘문 쪽으로 이어져요. 하늘문… 행성 북쪽 끝에 있는 그 거대한 고리요.' },
    ],
    outro: [
      { who: '하나', text: '둥지가 탔어요. 무리들이 흩어지면서 다 같은 쪽을 봤어요. 북쪽, 하늘문이요.' },
      { who: '관제', text: '하늘문에 파수대의 마지막 문지기와 잔해 군단의 파성기가 모였습니다. 신호는 그 문을 열려는 겁니다.' },
      { who: '룩', text: '문을 열면 무엇이 들어오는지, 또는 무엇이 나가는지. 어느 쪽이든 막아야겠군요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bNestFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 150, frontierData: 24 } },
    { id: 'bNestBase', type: 'baseHpAbove', ratio: 0.6, label: '기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bNestKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 140, frontierData: 22 } },
  ],
  rewards: {
    commanderExp: 1120,
    frontierData: 160,
    firstClearBonus: { commanderExp: 590, frontierData: 105 },
  },
};

export default mission;
