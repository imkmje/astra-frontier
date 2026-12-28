import type { MissionDef } from '../../engine/types';

/**
 * 특수 작전 (4.14) 호송: 수송 장갑차가 얼음 협곡 길을 따라 동쪽 전초기지까지 간다.
 * 수송대는 가까이 적이 있으면 멈춰 선다 → 길목의 무리를 먼저 치워 길을 열어야 한다.
 * 도착하면 하역하는 동안 버틴다.
 */
const mission: MissionDef = {
  id: 'convoyRun',
  name: '빙해 수송로',
  chapter: 90,
  briefing:
    '빙해 동쪽 끝 전초기지에 보급품을 실어 나른다. 수송 장갑차는 정해진 얼음길을 따라 천천히 간다. 길목마다 허기 무리가 숨어 있다. 앞서 나가 길을 열고, 옆에서 덮치는 무리로부터 수송대를 지켜라.',
  notes: [
    '수송 장갑차는 곁에 내 병력이 있어야 움직이고, 가까이 적이 있으면 멈춰 선다.',
    '수송대가 부서지면 작전 실패다.',
  ],
  order: 14,
  recommendedLevel: 10,
  startResources: { alloy: 360, ether: 130 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3000,
    height: 1600,
    terrain: {
      contourSeed: 7744,
      biome: 'ice',
      blockers: [
        [{ x: 700, y: 120 }, { x: 880, y: 100 }, { x: 900, y: 420 }, { x: 720, y: 440 }],
        [{ x: 1300, y: 1150 }, { x: 1480, y: 1130 }, { x: 1500, y: 1500 }, { x: 1320, y: 1520 }],
        [{ x: 2100, y: 100 }, { x: 2280, y: 80 }, { x: 2300, y: 420 }, { x: 2120, y: 440 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 220, y: 800 }, radius: 100, label: '서쪽 보급창', hp: 5400, turret: { damage: 34, cooldown: 0.8, range: 250 } },
      { id: 'cvStart', kind: 'waypoint', pos: { x: 420, y: 820 }, radius: 40, label: '출발점' },
      { id: 'gapA', kind: 'relay', post: 'outpost', pos: { x: 950, y: 700 }, radius: 70, label: '첫 길목', captureTime: 8,
        garrison: [{ unitId: 'en_leech', count: 8 }, { unitId: 'en_siphon', count: 2 }] },
      { id: 'cvW1', kind: 'waypoint', pos: { x: 1350, y: 900 }, radius: 40 },
      { id: 'gapB', kind: 'relay', post: 'outpost', pos: { x: 1750, y: 650 }, radius: 70, label: '얼음 다리', captureTime: 10,
        garrison: [{ unitId: 'en_maw', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'cvW2', kind: 'waypoint', pos: { x: 2150, y: 850 }, radius: 40 },
      { id: 'gapC', kind: 'relay', post: 'outpost', pos: { x: 2450, y: 1000 }, radius: 70, label: '마지막 길목', captureTime: 10,
        garrison: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 1 }, { unitId: 'en_siphon', count: 2 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'outpost', kind: 'waypoint', pos: { x: 2800, y: 800 }, radius: 80, label: '동쪽 전초기지' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 500, y: 350 }, radius: 60, label: '얼음 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 520, y: 1260 }, radius: 60, label: '언 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1600, y: 300 }, radius: 60, label: '협곡 에테르', captureTime: 9, etherPerSecond: 1.8 },
      { id: 'spN', kind: 'spawn', pos: { x: 1500, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1900, y: 1540 }, radius: 50, direction: 'south' },
      { id: 'spE', kind: 'spawn', pos: { x: 2940, y: 300 }, radius: 50, direction: 'northEast' },
    ],
    paths: [
      { id: 'road', points: ['cvStart', 'gapA', 'cvW1', 'gapB', 'cvW2', 'gapC', 'outpost'] },
    ],
  },
  convoy: { unitId: 'cv_hauler', pathId: 'road', speed: 16 },
  objectives: [
    { id: 'escort', type: 'escort', label: '수송대를 동쪽 전초기지까지 호송' },
    { id: 'unload', type: 'holdOut', duration: 120, label: '하역하는 동안 전초기지 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '서쪽 보급창을 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 300 }, alloy: 250, ether: 80, label: '후속 보급' },
    { id: 'sup2', trigger: { type: 'time', at: 600 }, alloy: 300, ether: 100, label: '두 번째 후속 보급' },
  ],
  waves: [
    { id: 'v01', label: '북쪽 매복', trigger: { type: 'time', at: 60 }, spawnPointId: 'spN', targetPointId: 'cvW1', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 10, spawnInterval: 0.3 }, { unitId: 'en_siphon', count: 2, spawnInterval: 1 }] },
    { id: 'v02', label: '남쪽 매복', trigger: { type: 'time', at: 170 }, spawnPointId: 'spS', targetPointId: 'cvW1', warningLead: 16,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'v03', label: '보급창 기습', trigger: { type: 'time', at: 260 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'v04', label: '다리 앞 매복', trigger: { type: 'time', at: 360 }, spawnPointId: 'spS', targetPointId: 'cvW2', warningLead: 16,
      groups: [{ unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'v05', label: '동쪽 무리', trigger: { type: 'time', at: 480 }, spawnPointId: 'spE', targetPointId: 'cvW2', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'v06', label: '굶주린 추격대', trigger: { type: 'time', at: 620 }, spawnPointId: 'spN', targetPointId: 'gapC', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'v07', label: '하역 방해', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 15 }, spawnPointId: 'spE', targetPointId: 'outpost', warningLead: 14,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'v08', label: '마지막 습격', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 55 }, spawnPointId: 'spS', targetPointId: 'outpost', warningLead: 16,
      groups: [{ unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '수송대는 호위가 곁에 있어야 움직이고, 가까이 적이 있으면 멈춰 섭니다. 함께 가며 길목을 치워 주십시오.' },
    { id: 'r2', trigger: { type: 'time', at: 62 }, who: '벡스', text: '북쪽에서 매복! 수송대 옆구리를 노립니다. 일부는 수송대 곁에 남겨 두세요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 2 }, who: '하나', text: '도착했어요! 짐을 내리는 동안 2분만 지켜 주세요.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '빙해 동쪽 전초기지가 보급이 끊겨 버티지 못하고 있습니다. 수송 장갑차 한 대분이면 됩니다.' },
      { who: '룩', text: '한 대라… 그만큼 지키기 쉽고, 그만큼 잃기도 쉽죠.' },
    ],
    outro: [
      { who: '하나', text: '보급 하역 끝! 전초기지가 다시 불을 켰어요.' },
      { who: '관제', text: '호송 작전 완료. 수송로를 지도에 표시해 두겠습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bCvFast', type: 'finishWithin', seconds: 900, label: '15분 안에 승리', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bCvBase', type: 'baseHpAbove', ratio: 0.8, label: '보급창 내구도 80% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bCvKills', type: 'kills', count: 80, label: '허기 무리 80기 처치', reward: { commanderExp: 140, frontierData: 23 } },
  ],
  rewards: {
    commanderExp: 1100,
    frontierData: 160,
    firstClearBonus: { commanderExp: 560, frontierData: 100 },
  },
};

export default mission;
