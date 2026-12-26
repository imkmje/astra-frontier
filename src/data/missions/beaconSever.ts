import type { MissionDef } from '../../engine/types';

/** 3장 두 번째 작전: 파수대를 계속 불러내는 봉화탑 셋을 부순다. 부술 때마다 남은 봉화가 더 세게 부른다 */
const mission: MissionDef = {
  id: 'beaconSever',
  name: '봉화를 끊어라',
  chapter: 3,
  briefing:
    '화산 지대 곳곳에 선 봉화탑 셋이 고원 전체의 파수대를 깨우고 있다. 봉화탑을 모두 부숴 신호를 끊어라. 하나를 부술 때마다 남은 봉화가 더 크게 울려 반격이 거세진다. 용암 줄기 사이 좁은 길을 잘 살펴라.',
  order: 9,
  recommendedLevel: 10,
  startResources: { alloy: 340, ether: 120 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2800,
    height: 1600,
    terrain: {
      contourSeed: 9292,
      biome: 'volcano',
      blockers: [
        [{ x: 950, y: 0 }, { x: 1120, y: 0 }, { x: 1100, y: 560 }, { x: 960, y: 600 }],
        [{ x: 950, y: 1600 }, { x: 960, y: 1000 }, { x: 1100, y: 1040 }, { x: 1120, y: 1600 }],
        [{ x: 1800, y: 640 }, { x: 1960, y: 620 }, { x: 1980, y: 960 }, { x: 1820, y: 980 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 800 }, radius: 100, label: '용암 지대 기지', hp: 5200, turret: { damage: 32, cooldown: 0.8, range: 250 } },
      { id: 'beaconN', kind: 'core', look: 'beacon', pos: { x: 1550, y: 300 }, radius: 85, label: '북쪽 봉화탑', hp: 7500,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'beaconS', kind: 'core', look: 'beacon', pos: { x: 1550, y: 1300 }, radius: 85, label: '남쪽 봉화탑', hp: 7500,
        garrison: [{ unitId: 'en_obelisk', count: 1 }, { unitId: 'en_spear', count: 2 }, { unitId: 'en_shard', count: 8 }] },
      { id: 'beaconE', kind: 'core', look: 'beacon', pos: { x: 2350, y: 800 }, radius: 95, label: '대봉화탑', hp: 11000,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 380 }, radius: 60, label: '흑요 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1220 }, radius: 60, label: '용암 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1400, y: 800 }, radius: 60, label: '협로 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'spE', kind: 'spawn', pos: { x: 2740, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2600, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2600, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'killN', type: 'destroy', pointId: 'beaconN', label: '북쪽 봉화탑 파괴' },
    { id: 'killS', type: 'destroy', pointId: 'beaconS', label: '남쪽 봉화탑 파괴' },
    { id: 'killE', type: 'destroy', pointId: 'beaconE', label: '대봉화탑 파괴' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '용암 지대 기지를 지켜라' },
  ],
  waves: [
    { id: 'b01', label: '봉화의 부름', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_shard', count: 12, spawnInterval: 0.35 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 'b02', label: '방벽 진군', trigger: { type: 'time', at: 150 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 'b03', label: '포격 결정 행렬', trigger: { type: 'time', at: 260 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_obelisk', count: 2, spawnInterval: 3 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 'b04', label: '첫 봉화의 복수', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 10 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'b05', label: '둘째 봉화의 복수', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 10 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 2, spawnInterval: 3 }, { unitId: 'en_shard', count: 12, spawnInterval: 0.35 }] },
    { id: 'b06', label: '고원의 메아리', trigger: { type: 'time', at: 420 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_spear', count: 5, spawnInterval: 0.7 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '벡스', text: '봉화탑 셋. 위아래 하나씩, 동쪽 끝에 제일 큰 놈. 가운데 협로만 지나면 다 닿습니다.' },
    { id: 'r2', trigger: { type: 'time', at: 150 }, who: '룩', text: '오벨리스크는 사거리가 아주 깁니다. 기지에 붙기 전에 먼저 잡으세요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 2 }, who: '하나', text: '하나 꺼졌어요! 그런데 남은 봉화 소리가 더 커졌습니다. 반격이 옵니다!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 2 }, who: '벡스', text: '둘째도 끝! 이제 대봉화탑만 남았습니다.', tone: 'good' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '봉화탑이 같은 박자로 울리고 있어요. 고원 아래 파수대들이 그 소리를 듣고 깨어나는 것 같아요.' },
      { who: '벡스', text: '그럼 소리를 끊으면 되겠네요. 제가 좋아하는 일입니다.' },
      { who: '관제', text: '하나를 부술 때마다 남은 봉화가 더 크게 울릴 겁니다. 부수는 순서를 정하고 들어가십시오.' },
    ],
    outro: [
      { who: '하나', text: '…고원이 조용해졌어요. 마지막 봉화가 가리키던 곳은 남동쪽 절벽 아래예요.' },
      { who: '룩', text: '발굴판에 있던 그 "문"이겠죠. 그리고 그걸 지키는 자도.' },
    ],
  },
  bonusObjectives: [
    { id: 'bBeaconFast', type: 'finishWithin', seconds: 720, label: '12분 안에 승리', reward: { commanderExp: 150, frontierData: 24 } },
    { id: 'bBeaconBase', type: 'baseHpAbove', ratio: 0.6, label: '기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bBeaconNodes', type: 'holdPoints', pointIds: ['alloyW', 'etherW', 'alloyC'], label: '광맥·에테르 3곳 동시 확보', reward: { commanderExp: 100, frontierData: 15 } },
  ],
  rewards: {
    commanderExp: 920,
    frontierData: 130,
    firstClearBonus: { commanderExp: 480, frontierData: 85 },
  },
};

export default mission;
