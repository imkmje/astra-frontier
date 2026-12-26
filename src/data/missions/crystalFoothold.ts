import type { MissionDef } from '../../engine/types';

/** 2장 첫 작전: 결정 황무지에 발을 들이고, 하늘에서 오는 적(그림자 날개)을 처음 만난다 */
const mission: MissionDef = {
  id: 'crystalFoothold',
  name: '결정 평원 교두보',
  chapter: 2,
  briefing:
    '잔해 군단을 몰아낸 뒤, 개척단은 동쪽 결정 황무지로 나아간다. 평원 한가운데 옛 신호탑을 되찾아 교두보를 세우고, 몰려드는 결정 군체를 버틴 뒤 동쪽 산란 둥지를 부숴라. 이곳의 적 일부는 하늘을 난다.',
  order: 5,
  recommendedLevel: 7,
  startResources: { alloy: 280, ether: 90 },
  baseAlloyPerSecond: 6,
  map: {
    width: 2600,
    height: 1500,
    terrain: {
      contourSeed: 5151,
      biome: 'crystal',
      blockers: [
        [{ x: 820, y: 200 }, { x: 1080, y: 160 }, { x: 1120, y: 420 }, { x: 860, y: 460 }],
        [{ x: 840, y: 1060 }, { x: 1100, y: 1020 }, { x: 1130, y: 1300 }, { x: 860, y: 1320 }],
        [{ x: 1650, y: 560 }, { x: 1760, y: 540 }, { x: 1780, y: 680 }, { x: 1660, y: 700 }],
        [{ x: 1650, y: 820 }, { x: 1770, y: 800 }, { x: 1790, y: 950 }, { x: 1670, y: 960 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 220, y: 750 }, radius: 95, label: '전진 기지', hp: 4200, turret: { damage: 26, cooldown: 0.85, range: 240 } },
      { id: 'relic_extractor', kind: 'relic', relic: 'extractor', pos: { x: 1400, y: 330 }, radius: 75, label: '고대 에테르 추출기', captureTime: 12 },
      { id: 'beacon', kind: 'relay', pos: { x: 1300, y: 750 }, radius: 95, label: '옛 신호탑', captureTime: 16,
        garrison: [{ unitId: 'en_carapace', count: 1 }, { unitId: 'en_spitter', count: 2 }, { unitId: 'en_mite', count: 8 }] },
      { id: 'alloyN', kind: 'alloyNode', pos: { x: 600, y: 330 }, radius: 60, label: '북쪽 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherS', kind: 'etherNode', pos: { x: 600, y: 1170 }, radius: 60, label: '남쪽 결정', captureTime: 6, etherPerSecond: 1.2 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1950, y: 300 }, radius: 60, label: '동쪽 결정', captureTime: 8, etherPerSecond: 1.6 },
      { id: 'nest', kind: 'core', look: 'hive', pos: { x: 2320, y: 750 }, radius: 105, label: '산란 둥지', hp: 8000,
        garrison: [{ unitId: 'en_carapace', count: 2 }, { unitId: 'en_spitter', count: 3 }, { unitId: 'en_mite', count: 10 }] },
      { id: 'spN', kind: 'spawn', pos: { x: 1300, y: 40 }, radius: 50, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 2560, y: 750 }, radius: 50, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 1300, y: 1460 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capBeacon', type: 'capture', pointId: 'beacon', label: '옛 신호탑 되찾기' },
    { id: 'hold', type: 'holdOut', duration: 120, label: '군체 역습 버티기 (하늘 조심)' },
    { id: 'killNest', type: 'destroy', pointId: 'nest', label: '산란 둥지 파괴' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '전진 기지를 지켜라' },
  ],
  waves: [
    { id: 'f01', label: '진드기 떼', trigger: { type: 'time', at: 40 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_mite', count: 12, spawnInterval: 0.35 }] },
    { id: 'f02', label: '포자충 무리', trigger: { type: 'time', at: 110 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_carapace', count: 1 }, { unitId: 'en_spitter', count: 3, spawnInterval: 1 }, { unitId: 'en_mite', count: 6, spawnInterval: 0.4 }] },
    { id: 'f03', label: '첫 비행 군체', trigger: { type: 'afterObjective', objectiveId: 'capBeacon', delay: 10 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_wraith', count: 4, spawnInterval: 0.8 }] },
    { id: 'f04', label: '신호탑 역습', trigger: { type: 'afterObjective', objectiveId: 'capBeacon', delay: 35 }, spawnPointId: 'spE', targetPointId: 'beacon', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 2 }, { unitId: 'en_spitter', count: 3, spawnInterval: 1 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.35 }] },
    { id: 'f05', label: '남쪽 비행 편대', trigger: { type: 'afterObjective', objectiveId: 'capBeacon', delay: 75 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_wraith', count: 5, spawnInterval: 0.7 }, { unitId: 'en_mite', count: 6, spawnInterval: 0.4 }] },
    { id: 'f06', label: '둥지 수비 떼', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 25 }, spawnPointId: 'spE', targetPointId: 'beacon', warningLead: 20,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 2 }, { unitId: 'en_wraith', count: 4, spawnInterval: 0.8 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '황무지 첫 교신입니다. 결정 때문에 전파가 거칠어요. 신호탑만 되찾으면 깨끗해집니다.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capBeacon', delay: 2 }, who: '하나', text: '신호탑 확보! …잠깐, 북쪽 하늘에 뭔가 날아옵니다. 바위를 그냥 넘어와요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 2 }, who: '관제', text: '역습을 버텼습니다. 동쪽 산란 둥지만 부수면 이 평원은 우리 겁니다.', tone: 'good' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '잔해 군단 본진이 무너진 뒤로 동쪽 결정 황무지에서 이상한 신호가 잡힙니다. 기계 신호가 아니에요.' },
      { who: '하나', text: '통신 장교 하나입니다. 신호 모양이… 숨 쉬는 것처럼 오르내립니다. 살아 있는 무언가일 거예요.' },
      { who: '관제', text: '평원 가운데 옛 신호탑부터 되찾으십시오. 거기서부터 길을 엽니다.' },
    ],
    outro: [
      { who: '하나', text: '둥지가 무너지자 신호가 한꺼번에 동쪽으로 물러났어요. 저쪽 협곡에… 훨씬 큰 신호가 하나 있습니다.' },
      { who: '관제', text: '교두보는 세웠습니다. 다음은 그 협곡입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFootNodes', type: 'holdPoints', pointIds: ['alloyN', 'etherS', 'etherE'], label: '광맥·결정 3곳 동시 확보', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bFootKills', type: 'kills', count: 50, label: '적 50기 처치', reward: { commanderExp: 100, frontierData: 16 } },
    { id: 'bFootBase', type: 'baseHpAbove', ratio: 0.7, label: '기지 내구도 70% 이상 지키며 승리', reward: { commanderExp: 100, frontierData: 15 } },
  ],
  rewards: {
    commanderExp: 670,
    frontierData: 90,
    firstClearBonus: { commanderExp: 360, frontierData: 60 },
  },
};

export default mission;
