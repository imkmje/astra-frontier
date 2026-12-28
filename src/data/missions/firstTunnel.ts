import type { MissionDef } from '../../engine/types';

/**
 * 13장 둘째 작전: 첫 굴. 마을 북쪽에 드러난 심층족 굴 입구 둘을 쥐면 땅속 길이 열린다(땅속 길 처음 등장, MissionDef.tunnels).
 * 굴 건너편 바위 능선 너머에 굶주림의 뿌리 마디 셋이 땅을 덮고 있다(뿌리 번짐 처음 등장, cd_rootNode).
 * 땅속 길로 건너가 마디 셋을 부순다. 걸어서도 갈 수 있지만 능선 남쪽 끝을 크게 돌아야 한다.
 * 미친 무리는 먹힌 굴(적 땅속 길 tE)로 진지 남쪽에 기습해 온다.
 */
const mission: MissionDef = {
  id: 'firstTunnel',
  name: '첫 굴',
  chapter: 13,
  enemyBoost: { hp: 0.1, damage: 0.05 },
  briefing:
    '마을 북쪽에 심층족의 굴 입구 둘이 드러났다. 입구를 쥐면 오드라가 굴을 열어 준다. 능선 너머에는 검붉은 뿌리가 땅을 덮고 있다. 뿌리가 솟아난 뿌리 마디 셋을 부숴라.',
  notes: [
    '굴 입구 둘레(누런 고리)로 병력을 보내면 땅속으로 사라졌다가 몇 초 뒤 능선 너머 짝 입구로 나온다.',
    '뿌리 위에 선 우리 병력은 조금씩 살이 빨려 나가고, 미친 무리는 오히려 아문다.',
    '미친 무리는 먹힌 굴을 타고 진지 남쪽으로 기습해 온다.',
  ],
  order: 43,
  recommendedLevel: 17,
  startResources: { alloy: 500, ether: 190 },
  baseAlloyPerSecond: 7,
  tunnels: [
    { id: 'tA', a: { x: 1330, y: 420 }, b: { x: 2050, y: 420 }, radius: 120, travel: 3, openAfter: 'capA', label: '윗굴' },
    { id: 'tB', a: { x: 1330, y: 1050 }, b: { x: 2050, y: 1050 }, radius: 120, travel: 3, openAfter: 'capB', label: '아랫굴' },
    // 미친 무리의 기습 길 (먹힌 굴): 동쪽 끝에서 진지 남쪽으로
    { id: 'tE', a: { x: 2950, y: 1500 }, b: { x: 820, y: 1480 }, radius: 90, travel: 4, side: 'enemy', label: '먹힌 굴' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1314,
      biome: 'canyon',
      blockers: [
        // 마을과 뿌리밭을 가르는 바위 능선 (남쪽 끝만 트였다)
        [{ x: 1580, y: 0 }, { x: 1780, y: 0 }, { x: 1800, y: 480 }, { x: 1600, y: 500 }],
        [{ x: 1600, y: 480 }, { x: 1800, y: 460 }, { x: 1790, y: 960 }, { x: 1590, y: 980 }],
        [{ x: 1590, y: 960 }, { x: 1790, y: 940 }, { x: 1780, y: 1380 }, { x: 1580, y: 1400 }],
        [{ x: 900, y: 700 }, { x: 1040, y: 680 }, { x: 1060, y: 860 }, { x: 920, y: 880 }],
        [{ x: 2650, y: 1250 }, { x: 2790, y: 1230 }, { x: 2810, y: 1410 }, { x: 2670, y: 1430 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '잠깬터 북쪽 진지', hp: 7200, turret: { damage: 44, cooldown: 0.8, range: 270 } },
      { id: 'mouthA', kind: 'relay', post: 'tunnel', pos: { x: 1200, y: 420 }, radius: 85, label: '윗굴 입구', captureTime: 14,
        garrison: [{ unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_worm', count: 6 }, { unitId: 'cd_spitter', count: 2 }] },
      { id: 'mouthB', kind: 'relay', post: 'tunnel', pos: { x: 1200, y: 1050 }, radius: 85, label: '아랫굴 입구', captureTime: 14,
        garrison: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_thrower', count: 3 }] },
      // 뿌리 마디 셋 (마디는 웨이브 n1~n3 이 이 자리에 세운다)
      { id: 'node1', kind: 'waypoint', pos: { x: 2350, y: 330 }, radius: 70, label: '뿌리 마디',
        garrison: [{ unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_worm', count: 4 }] },
      { id: 'node2', kind: 'waypoint', pos: { x: 2420, y: 1060 }, radius: 70, label: '뿌리 마디',
        garrison: [{ unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_spitter', count: 3 }, { unitId: 'cd_jaw', count: 2 }] },
      { id: 'node3', kind: 'waypoint', pos: { x: 2850, y: 700 }, radius: 70, label: '뿌리 마디',
        garrison: [{ unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_worm', count: 4 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 400 }, radius: 60, label: '진지 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1380 }, radius: 60, label: '굴 앞 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 2150, y: 750 }, radius: 60, label: '능선 너머 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2950, y: 1250 }, radius: 60, label: '뿌리밭 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capA', type: 'capture', pointId: 'mouthA', label: '윗굴 입구 쥐기' },
    { id: 'capB', type: 'capture', pointId: 'mouthB', label: '아랫굴 입구 쥐기' },
    { id: 'roots', type: 'intercept', waveIds: ['n1', 'n2', 'n3'], maxLeaks: 99, label: '능선 너머 뿌리 마디 셋 부수기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터 북쪽 진지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 4 }, alloy: 340, ether: 120, label: '마을 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 4 }, alloy: 440, ether: 160, label: '오드라가 내준 굴 속 광석' },
  ],
  waves: [
    // 뿌리 마디 (처음부터 서 있다)
    { id: 'n1', label: '뿌리 마디', quiet: true, trigger: { type: 'time', at: 1 }, spawnPointId: 'node1', targetPointId: 'node1', warningLead: 0,
      groups: [{ unitId: 'cd_rootNode', count: 1 }] },
    { id: 'n2', label: '뿌리 마디', quiet: true, trigger: { type: 'time', at: 1 }, spawnPointId: 'node2', targetPointId: 'node2', warningLead: 0,
      groups: [{ unitId: 'cd_rootNode', count: 1 }] },
    { id: 'n3', label: '뿌리 마디', quiet: true, trigger: { type: 'time', at: 1 }, spawnPointId: 'node3', targetPointId: 'node3', warningLead: 0,
      groups: [{ unitId: 'cd_rootNode', count: 1 }] },
    { id: 'f01', label: '능선을 돌아온 굴벌레 떼', trigger: { type: 'time', at: 45 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'f02', label: '먹힌 굴의 기습', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 15 }, tunnelId: 'tE', spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_jaw', count: 5, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 2, spawnInterval: 0.8 }] },
    { id: 'f03', label: '윗굴을 노리는 무리', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 50 }, spawnPointId: 'spSE', targetPointId: 'mouthA', warningLead: 16,
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'f04', label: '아랫굴을 노리는 무리', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 25 }, spawnPointId: 'spSE', targetPointId: 'mouthB', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_trapper', count: 2, spawnInterval: 1 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 'f05', label: '먹힌 굴의 두 번째 기습', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 60 }, tunnelId: 'tE', spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_tendril', count: 5, spawnInterval: 0.3 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'f06', label: '뿌리밭 수비대', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 100 }, spawnPointId: 'spE', targetPointId: 'node2', warningLead: 16,
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_inker', count: 3, spawnInterval: 0.8 }] },
    { id: 'f07', label: '먹힌 굴의 거수', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 150 }, tunnelId: 'tE', spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_jaw', count: 5, spawnInterval: 0.4 }] },
    { id: 'f08', label: '북동쪽 무리', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 200 }, spawnPointId: 'spNE', targetPointId: 'node1', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'cd_digger', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '굴 입구 둘 다 미친 무리가 차지하고 있습니다. 능선 너머에서 뿌리 반응이 셋 잡힙니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 20 }, who: '오드라', text: '입구. 쥐어라. 길. 연다.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 2 }, who: '관제', text: '윗굴 입구 확보. 굴이 열렸습니다. 입구 고리로 병력을 보내면 능선 너머로 나옵니다.', tone: 'good' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 12 }, who: '하나', text: '진지 남쪽 땅 밑에서 뭔가 올라와요! 미친 무리도 굴을 써요!', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 2 }, who: '관제', text: '아랫굴도 열렸습니다. 능선 너머 뿌리 마디 셋을 부수십시오.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 30 }, who: '모르간', text: '이 뿌리… 일곱째 닻 그 틈에서 본 거랑 같은 색이에요.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 75 }, who: '셀린', text: '뿌리가 심층족 아이들 발목을 감고 있어요. 감긴 아이들은 상처가 금방 아물어요. 그게 더 무서워요.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 130 }, who: '벡스', text: '굴로 쑥 들어갔다 쑥 나오니까 속이 울렁거려요. 벌레들은 이걸 매일 한다고요?' },
    { id: 'r9', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 100 }, who: '에코', text: '뿌리에 감긴 아이들 넋이 말해. 배고프대. 자기 배가 아니라, 뿌리가.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '마을 북쪽 바위 능선 아래에서 심층족 굴 입구 둘이 드러났습니다.' },
      { who: '오드라', text: '우리 굴. 빼앗겼다. 되찾아라.' },
      { who: '셀린', text: '오드라가 굴을 내주겠대요. 심층족이 남한테 굴을 내주는 건 처음 봐요.' },
      { who: '룩', text: '남의 집 지하실로 들어가는 거네요. 신발은 벗어야 하나요?' },
    ],
    outro: [
      { who: '관제', text: '뿌리 마디 셋 파괴. 능선 너머의 뿌리가 시들어 걷힙니다.' },
      { who: '모르간', text: '시든 뿌리 끝을 따라가 봤어요. 전부 아래로, 더 깊은 데로 뻗어 있어요.' },
      { who: '오드라', text: '깊은 곳. 무언가. 먹는다. 광맥을. …큰 것이다.' },
      { who: '관제', text: '마을 광맥의 수치가 떨어집니다. 무언가 아래에서 광맥을 갉아먹고 있습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFtFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 240, frontierData: 38 } },
    { id: 'bFtHold', type: 'holdPoints', pointIds: ['mouthA', 'mouthB'], label: '굴 입구 둘을 동시에 쥐기', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bFtKills', type: 'kills', count: 65, label: '적 65기 처치', reward: { commanderExp: 220, frontierData: 35 } },
  ],
  rewards: {
    commanderExp: 3000,
    frontierData: 490,
    firstClearBonus: { commanderExp: 1650, frontierData: 305 },
  },
};

export default mission;
