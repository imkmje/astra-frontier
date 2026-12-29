import type { MissionDef } from '../../engine/types';

/**
 * 11장 둘째 작전: 본국 친위대. 본국에서 직접 내려온 총독 직속 친위대가 좌표 7 아래 진지를 되찾으러 온다.
 * 진지를 쥔 뒤 친위대 지휘관 셋과 차례로 싸운다(보스 연전). 사이마다 짧은 정비 시간.
 *  ① 방패 보행기 「보루」 — 겨눈 쪽 직격을 막는다 (frontGuard). 옆으로 돌아 친다.
 *  ② 저격 포대 「매의 눈」 — 아주 멀리서 한 표적을 잇달아 쏘며 점점 세게 (focusRamp). 거리를 좁힌다.
 *  ③ 강습 기갑 「망치」 — 빠르게 달려들어 내리치고 충격파로 밀쳐 내고 멈춰 세운다 (cleave slam · knock · stun). 흩어진다.
 */
const mission: MissionDef = {
  id: 'homeGuard',
  name: '본국 친위대',
  chapter: 11,
  enemyBoost: { hp: 0.62, damage: 0.42 },
  briefing:
    '본국에서 총독 직속 친위대가 내려왔다. 먼저 고리 아래 진지를 쥐어라. 그러면 친위대 지휘관 셋이 차례로 내려온다. 지휘관 사이에는 짧은 정비 시간이 있다.',
  notes: [
    '「보루」는 겨눈 쪽의 총탄을 방패로 막는다. 옆으로 돌아 쳐라.',
    '「매의 눈」은 아주 멀리서 한 표적만 잇달아 쏜다. 빨리 붙어라.',
    '「망치」는 달려들어 땅을 내리친다. 뭉치지 마라.',
  ],
  order: 37,
  recommendedLevel: 15,
  startResources: { alloy: 460, ether: 170 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1172,
      biome: 'crystal',
      blockers: [
        [{ x: 950, y: 300 }, { x: 1120, y: 280 }, { x: 1140, y: 560 }, { x: 970, y: 580 }],
        [{ x: 950, y: 1240 }, { x: 1120, y: 1220 }, { x: 1140, y: 1500 }, { x: 970, y: 1520 }],
        [{ x: 2150, y: 640 }, { x: 2300, y: 620 }, { x: 2320, y: 780 }, { x: 2170, y: 800 }],
        [{ x: 2150, y: 1000 }, { x: 2300, y: 980 }, { x: 2320, y: 1160 }, { x: 2170, y: 1180 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 고리 전초', hp: 8600, turret: { damage: 56, cooldown: 0.8, range: 270 } },
      { id: 'camp', kind: 'relay', post: 'outpost', pos: { x: 1550, y: 900 }, radius: 95, label: '고리 아래 진지', captureTime: 18,
        garrison: [{ unitId: 'ug_lancer', count: 1 }, { unitId: 'ug_shield', count: 3 }, { unitId: 'ug_guard', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 420 }, radius: 60, label: '결정 밑 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 620, y: 1380 }, radius: 60, label: '전초 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1550, y: 1500 }, radius: 60, label: '진지 밑 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1550, y: 300 }, radius: 60, label: '고리 기슭 에테르', captureTime: 9, etherPerSecond: 2 },
      { id: 'lz', kind: 'spawn', pos: { x: 2900, y: 900 }, radius: 70, direction: 'east', label: '친위대 강하장' },
      { id: 'lzN', kind: 'spawn', pos: { x: 2850, y: 330 }, radius: 60, direction: 'northEast', label: '북쪽 사격 진지' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spSW', kind: 'spawn', pos: { x: 500, y: 1740 }, radius: 50, direction: 'southWest' },
      { id: 'spNW', kind: 'spawn', pos: { x: 500, y: 60 }, radius: 50, direction: 'northWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap', type: 'capture', pointId: 'camp', label: '고리 아래 진지 쥐기' },
    {
      id: 'guard', type: 'bossRush', label: '친위대 지휘관 셋 쓰러뜨리기', targetPointId: 'camp',
      stages: [
        { unitId: 'ug_bulwark', label: '방패 보행기 「보루」', spawnAt: 'lz', intermission: 35, escorts: [{ unitId: 'ug_shield', count: 2 }, { unitId: 'ug_guard', count: 4 }] },
        { unitId: 'ug_hawkeye', label: '저격 포대 「매의 눈」', spawnAt: 'lzN', intermission: 45, escorts: [{ unitId: 'ug_guard', count: 4 }, { unitId: 'ug_shield', count: 2 }] },
        { unitId: 'ug_hammer', label: '강습 기갑 「망치」', spawnAt: 'lz', intermission: 45, escorts: [{ unitId: 'ug_lancer', count: 1 }, { unitId: 'ug_guard', count: 4 }] },
      ],
    },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 고리 전초를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 4 }, alloy: 380, ether: 130, label: '진지 창고에서 찾은 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 260 }, alloy: 420, ether: 150, label: '잠깬터 정비 보급' },
  ],
  waves: [
    { id: 'g01', label: '친위대 정찰', trigger: { type: 'time', at: 50 }, spawnPointId: 'lz', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'ug_guard', count: 8, spawnInterval: 0.4 }, { unitId: 'ug_shield', count: 1 }] },
    { id: 'g02', label: '북쪽 공격기', trigger: { type: 'time', at: 145 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 3, spawnInterval: 0.8 }] },
    { id: 'g03', label: '진지 탈환 분대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 70 }, spawnPointId: 'spSW', targetPointId: 'camp', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'ug_guard', count: 5, spawnInterval: 0.4 }, { unitId: 'ug_shield', count: 1 }] },
    { id: 'g04', label: '포대 지원', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 150 }, spawnPointId: 'spSE', targetPointId: 'camp', warningLead: 18,
      groups: [{ unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'g05', label: '양 날개 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 230 }, spawnPointId: 'spNW', targetPointId: 'camp', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 5, spawnInterval: 0.8 }] },
    { id: 'g06', label: '친위 기갑 중대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 320 }, spawnPointId: 'spSE', targetPointId: 'camp', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'ug_lancer', count: 2, spawnInterval: 1.5 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }] },
    { id: 'g07', label: '전초 뒤 습격', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 440 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'ug_shield', count: 2, spawnInterval: 1 }, { unitId: 'ug_guard', count: 5, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '본국 친위대 강하 확인. 호출 부호 셋. 지휘관급 기체가 셋입니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 40 }, who: '오텔', text: '친위대는 본대 규정을 따르지 않습니다. 총독에게만 답합니다. 조심하십시오.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, who: '하나', text: '진지 확보! 강하장에 큰 게 내려와요. 방패를 든… 집채만 한 보행기예요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 26 }, who: '벡스', text: '정면으로 쏘면 다 튕겨 나가요! 옆구리로 돌아요, 옆구리!' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 200 }, who: '룩', text: '본국은 길 빌리러 오면서 방패, 저격수, 망치까지 챙겼군요. 꽤 무거운 부탁이네요.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 330 }, who: '세베린', text: '친위대는 본국의 자랑이네. 그들이 쓰러진다면… 자네들이 옳은 쪽일지도 모르지. 그래도 나는 멈추지 않네.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '본국 친위대가 좌표 7 아래로 내려옵니다. 연합 본대와는 다른 지휘 계통입니다.' },
      { who: '오텔', text: '친위대 지휘관 셋은 본국 전쟁 기록에 이름이 남은 사람들입니다. 보루, 매의 눈, 망치. 하나씩 오면 다행입니다.' },
      { who: '벡스', text: '셋이 한꺼번에 안 온다고요? 그럼 줄 세워서 하나씩 눕히면 되겠네요.' },
      { who: '하나', text: '진지를 먼저 잡아야 해요. 거기서 강하장이 다 보여요!' },
    ],
    outro: [
      { who: '관제', text: '친위대 지휘관 셋 모두 격파. 조종사들은 살아 있습니다. 로건 부대가 수습합니다.' },
      { who: '하나', text: '망치 조종사가 그러는데요… 본국은 이미 작년 겨울부터 배급을 줄였대요.' },
      { who: '룩', text: '배고픈 나라가 문 너머에서 빵을 찾는다라. 그 빵이 무엇을 먹고 사는지는 모르고.' },
      { who: '관제', text: '11장 둘째 작전 완료. 세베린의 기함이 닻 쪽으로 움직입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bHgFast', type: 'finishWithin', seconds: 900, label: '15분 안에 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bHgBase', type: 'baseHpAbove', ratio: 0.6, label: '전초 내구도 60% 이상 지키며 승리', reward: { commanderExp: 190, frontierData: 30 } },
    { id: 'bHgKills', type: 'kills', count: 35, label: '적 35기 처치', reward: { commanderExp: 200, frontierData: 33 } },
  ],
  rewards: {
    commanderExp: 2550,
    frontierData: 410,
    firstClearBonus: { commanderExp: 1300, frontierData: 240 },
  },
};

export default mission;
