import type { MissionDef } from '../../engine/types';

/** 2장 마지막 작전: 보조 둥지 둘을 부수면 여왕 군체 「모태」가 직접 나온다 (새끼를 낳고, 다칠수록 사나워지는 보스) */
const mission: MissionDef = {
  id: 'hiveHeart',
  name: '모태의 둥지',
  chapter: 2,
  briefing:
    '협곡 끝, 결정 군체의 심장부. 양쪽 보조 둥지를 부수면 여왕 군체 「모태」가 직접 기어 나온다. 모태는 싸우는 내내 진드기를 낳고, 다칠수록 껍질이 단단해지고 사나워진다. 새끼에 휘말리지 말고 본체를 노려라.',
  order: 7,
  recommendedLevel: 9,
  startResources: { alloy: 320, ether: 110 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2600,
    height: 1600,
    terrain: {
      contourSeed: 7373,
      biome: 'jungle',
      blockers: [
        [{ x: 900, y: 700 }, { x: 1060, y: 680 }, { x: 1080, y: 900 }, { x: 920, y: 920 }],
        [{ x: 1500, y: 300 }, { x: 1650, y: 280 }, { x: 1680, y: 440 }, { x: 1520, y: 460 }],
        [{ x: 1500, y: 1140 }, { x: 1660, y: 1120 }, { x: 1680, y: 1300 }, { x: 1520, y: 1320 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 800 }, radius: 100, label: '전방 지휘소', hp: 5000, turret: { damage: 30, cooldown: 0.8, range: 250 } },
      { id: 'nestN', kind: 'core', look: 'hive', pos: { x: 1250, y: 260 }, radius: 90, label: '북쪽 보조 둥지', hp: 5200,
        garrison: [{ unitId: 'en_carapace', count: 2 }, { unitId: 'en_spitter', count: 3 }, { unitId: 'en_mite', count: 8 }] },
      { id: 'nestS', kind: 'core', look: 'hive', pos: { x: 1250, y: 1340 }, radius: 90, label: '남쪽 보조 둥지', hp: 5200,
        garrison: [{ unitId: 'en_carapace', count: 1 }, { unitId: 'en_wraith', count: 4 }, { unitId: 'en_spitter', count: 2 }, { unitId: 'en_mite', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 420 }, radius: 60, label: '서북 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1180 }, radius: 60, label: '서남 결정', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1600, y: 800 }, radius: 60, label: '심장부 결정', captureTime: 9, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 2540, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2400, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2400, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'killN', type: 'destroy', pointId: 'nestN', label: '북쪽 보조 둥지 파괴' },
    { id: 'killS', type: 'destroy', pointId: 'nestS', label: '남쪽 보조 둥지 파괴' },
    { id: 'boss', type: 'intercept', waveIds: ['h06', 'h07'], maxLeaks: 99, label: '여왕 군체 「모태」 처치' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '전방 지휘소를 지켜라' },
  ],
  waves: [
    { id: 'h01', label: '심장부 진드기', trigger: { type: 'time', at: 40 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_mite', count: 14, spawnInterval: 0.3 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
    { id: 'h02', label: '북동 비행 떼', trigger: { type: 'time', at: 110 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_wraith', count: 6, spawnInterval: 0.6 }] },
    { id: 'h03', label: '갑각 행렬', trigger: { type: 'time', at: 190 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 3, spawnInterval: 2 }, { unitId: 'en_spitter', count: 3, spawnInterval: 1 }, { unitId: 'en_mite', count: 8, spawnInterval: 0.35 }] },
    { id: 'h04', label: '둥지 복수 떼', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 10 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_wraith', count: 5, spawnInterval: 0.6 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.3 }] },
    { id: 'h05', label: '남동 갑각대', trigger: { type: 'time', at: 300 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 2 }, { unitId: 'en_spitter', count: 4, spawnInterval: 0.8 }] },
    { id: 'h06', label: '여왕 군체 「모태」', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 20 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 25,
      groups: [{ unitId: 'en_hiveMother', count: 1 }, { unitId: 'en_carapace', count: 3, spawnInterval: 2 }, { unitId: 'en_spitter', count: 4, spawnInterval: 1 }, { unitId: 'en_mite', count: 6, spawnInterval: 0.3 }] },
    { id: 'h07', label: '모태 호위 비행대', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 50 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_wraith', count: 8, spawnInterval: 0.5 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '벡스', text: '둥지 두 개, 위아래로 하나씩. 순서는 상관없지만 둘 다 부숴야 "어미"가 나온답니다.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 2 }, who: '벡스', text: '하나 날렸습니다! 남은 건 남쪽 둥지.', tone: 'good' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 3 }, who: '하나', text: '심장부에서 거대한 신호가 움직입니다… 모태가 나와요. 새끼를 계속 낳는다니, 본체를 먼저 노리세요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '협곡 끝 신호가 이제 또렷해요. 하나의 커다란 심장 박동 같아요.' },
      { who: '벡스', text: '양쪽에 보조 둥지가 있고, 둘 다 무너지면 본체가 직접 나올 겁니다. 그때가 기회죠.' },
      { who: '룩', text: '조사대 말로는 그 "어미"가 싸우면서도 새끼를 낳는대요. 오래 끌수록 불리합니다.' },
    ],
    outro: [
      { who: '하나', text: '…심장 박동이 멈췄습니다. 밀림 전체 신호가 조용해졌어요.' },
      { who: '하나', text: '그런데요, 마지막 박동은 화난 소리가 아니었어요. 아픈 소리 같았어요. 무언가에 오래 시달리던 것처럼요.' },
      { who: '관제', text: '2장 작전 완료. 결정 황무지와 둥지 밀림은 이제 개척단의 땅입니다. 모두 수고했습니다.' },
      { who: '벡스', text: '다음엔 더 큰 걸 날려 보고 싶네요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bHiveFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 140, frontierData: 22 } },
    { id: 'bHiveBase', type: 'baseHpAbove', ratio: 0.6, label: '지휘소 내구도 60% 이상 지키며 승리', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bHiveNodes', type: 'holdPoints', pointIds: ['alloyW', 'etherW', 'etherC'], label: '광맥·결정 3곳 동시 확보', reward: { commanderExp: 100, frontierData: 15 } },
  ],
  rewards: {
    commanderExp: 840,
    frontierData: 120,
    firstClearBonus: { commanderExp: 450, frontierData: 80 },
  },
};

export default mission;
