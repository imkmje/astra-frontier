import type { MissionDef } from '../../engine/types';

/**
 * 10장 마지막 작전 (5.10): 총독의 열쇠. 세베린의 지휘 수송선이 닻을 여는 암호 장치 「개문 열쇠」를 싣고 좌표 7 쪽으로 달아나려 한다.
 * 활주로 관문을 쥐고(점령) → 길을 막은 돌격 함선 「철벽」을 뚫고(보스 연전 한 단계, 체력 구간마다 포문이 열려 함포 포대를 내려놓는다)
 * → 이륙해 활주로를 돌아 북동쪽으로 빠지는 수송선을 부순다(추격).
 * 결말: 수송선은 부쉈지만 열쇠는 둘이었다. 하나는 이미 좌표 7에 있다.
 */
const mission: MissionDef = {
  id: 'governorsKey',
  name: '총독의 열쇠',
  chapter: 10,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.5, damage: 0.3 },
  briefing:
    '총독 세베린이 「개문 열쇠」를 지휘 수송선에 싣고 좌표 7로 가려 한다. 먼저 활주로 관문을 쥐어라. 그러면 길을 막고 앉은 돌격 함선 「철벽」이 몸을 일으킨다. 「철벽」을 쓰러뜨리면 수송선이 이륙한다. 빠져나가기 전에 부숴라.',
  notes: [
    '「철벽」은 체력이 깎일 때마다 포문을 열어 함포 포대를 내려놓으며 천천히 기지 쪽으로 밀고 온다.',
    '수송선은 활주로를 한 바퀴 돌아 북동쪽 출구(붉은 X 표시)로 빠진다.',
  ],
  order: 35,
  recommendedLevel: 15,
  startResources: { alloy: 470, ether: 175 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1212,
      biome: 'dust',
      blockers: [
        [{ x: 800, y: 380 }, { x: 980, y: 360 }, { x: 1000, y: 620 }, { x: 820, y: 640 }],
        [{ x: 800, y: 1160 }, { x: 980, y: 1140 }, { x: 1000, y: 1400 }, { x: 820, y: 1420 }],
        [{ x: 1750, y: 380 }, { x: 1920, y: 360 }, { x: 1940, y: 600 }, { x: 1770, y: 620 }],
        [{ x: 2650, y: 1180 }, { x: 2780, y: 1160 }, { x: 2800, y: 1360 }, { x: 2670, y: 1380 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 활주로 전초', hp: 8500, turret: { damage: 50, cooldown: 0.8, range: 280 } },
      { id: 'gate', kind: 'relay', post: 'gate', pos: { x: 1350, y: 900 }, radius: 95, label: '활주로 관문', captureTime: 16,
        garrison: [{ unitId: 'un_shield', count: 4 }, { unitId: 'un_rifle', count: 8 }, { unitId: 'un_walker', count: 2 }, { unitId: 'un_howitzer', count: 1 }] },
      { id: 'shipBay', kind: 'waypoint', pos: { x: 2250, y: 900 }, radius: 80, label: '「철벽」 착지점' },
      // 수송선 이륙 경로: 활주로 남쪽을 한 바퀴 돌아 북동쪽으로
      { id: 'f0', kind: 'waypoint', pos: { x: 2550, y: 1000 }, radius: 30, label: '지휘 수송선' },
      { id: 'f1', kind: 'waypoint', pos: { x: 2250, y: 1450 }, radius: 30 },
      { id: 'f2', kind: 'waypoint', pos: { x: 2700, y: 1620 }, radius: 30 },
      { id: 'f3', kind: 'waypoint', pos: { x: 3050, y: 1050 }, radius: 30 },
      { id: 'f4', kind: 'waypoint', pos: { x: 2950, y: 450 }, radius: 30 },
      { id: 'exit', kind: 'waypoint', pos: { x: 3150, y: 90 }, radius: 40, label: '좌표 7 항로' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 380 }, radius: 60, label: '전초 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1420 }, radius: 60, label: '전초 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1450, y: 1500 }, radius: 60, label: '활주로 옆 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1450, y: 300 }, radius: 60, label: '관제탑 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 700 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2600, y: 60 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3120, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1300, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
    ],
    paths: [
      { id: 'flight', points: ['f0', 'f1', 'f2', 'f3', 'f4', 'exit'] },
    ],
  },
  objectives: [
    { id: 'cap', type: 'capture', pointId: 'gate', label: '활주로 관문 쥐기' },
    { id: 'wall', type: 'bossRush', label: '돌격 함선 「철벽」 뚫기',
      stages: [{ unitId: 'un_ironwall', spawnAt: 'shipBay', intermission: 24, escorts: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_shield', count: 3 }] }] },
    { id: 'key', type: 'chase', label: '「개문 열쇠」를 실은 지휘 수송선 부수기', unitId: 'un_shuttle', pathId: 'flight', speed: 24, delay: 34, warnSeconds: 20,
      escorts: [{ unitId: 'un_gunship', count: 3 }, { unitId: 'un_walker', count: 1 }] },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 활주로 전초를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 150 }, alloy: 320, ether: 110, label: '오텔 부대 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, alloy: 420, ether: 150, label: '결전 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'wall', delay: 2 }, alloy: 380, ether: 140, label: '추격 보급' },
  ],
  waves: [
    { id: 'g01', label: '총독파 순찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }] },
    { id: 'g02', label: '관문 증원', trigger: { type: 'time', at: 110 }, spawnPointId: 'spN', targetPointId: 'gate', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'g03', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 35 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    { id: 'g04', label: '「철벽」을 따르는 중대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 95 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_howitzer', count: 1, spawnInterval: 1.2 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'g05', label: '빈 전초를 노리는 분대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 165 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'g06', label: '남쪽 포대 행렬', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 235 }, spawnPointId: 'spSE', targetPointId: 'gate', warningLead: 18,
      groups: [{ unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_walker', count: 1, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'g07', label: '수송선 엄호 공격기', trigger: { type: 'afterObjective', objectiveId: 'wall', delay: 45 }, spawnPointId: 'spE', targetPointId: 'gate', warningLead: 12, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '세베린', text: '오텔에게 들었겠지. 그래, 열쇠는 여기 있네. 문은 잠깐만 열 걸세. 본국이 숨 쉴 만큼만.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 40 }, who: '오텔', text: '「철벽」은 처음엔 포문 하나만 엽니다. 깎일수록 더 엽니다. 규정상 알려 드리면 안 되는 정보입니다.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 2 }, who: '관제', text: '관문 확보. 활주로 한가운데에서 「철벽」이 선체를 일으킵니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 40 }, who: '모르간', text: '「철벽」이 내려놓는 포대는 움직이지 못해요. 포대부터 치우고 본체로 가요!' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'wall', delay: 2 }, who: '하나', text: '「철벽」 쓰러졌어요! 그런데 활주로 끝에서 엔진 소리가… 수송선이 떠요!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'wall', delay: 16 }, who: '벡스', text: '활주로를 한 바퀴 돌아서 북동쪽으로 빠진대요! 질러가서 막아요!' },
  ],
  dialogue: {
    intro: [
      { who: '오텔', text: '총독님의 지휘 수송선은 활주로 끝에 있습니다. 그 앞을 돌격 함선 「철벽」이 막고 있습니다.' },
      { who: '관제', text: '관문을 쥐고, 「철벽」을 뚫고, 수송선이 빠져나가기 전에 부숩니다. 실린 것은 「개문 열쇠」입니다.' },
      { who: '벡스', text: '배가 땅에 내려앉았다고요? 그럼 그냥 큰 과녁이죠.' },
      { who: '하나', text: '수송선이 이륙하면 활주로를 한 바퀴 돌아서 북동쪽으로 빠져요. 그 사이가 마지막 기회예요!' },
    ],
    outro: [
      { who: '관제', text: '지휘 수송선 격추. 잔해에서 「개문 열쇠」를 찾았습니다.' },
      { who: '모르간', text: '…이상해요. 암호 판이 반쪽이에요. 짝이 맞는 다른 반쪽이 있어요.' },
      { who: '오텔', text: '열쇠는 둘이었습니다. 하나는 이미 좌표 7에 있습니다. 총독님은 처음부터 이 수송선을 미끼로 쓰셨군요.' },
      { who: '세베린', text: '미안하네. 자네들은 늘 한 걸음 늦는군. 좌표 7에서 기다리겠네.' },
      { who: '관제', text: '10장 완료. 다음 목적지는 하늘문 고리의 일곱째 닻, 좌표 7입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bGkFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 230, frontierData: 36 } },
    { id: 'bGkBase', type: 'baseHpAbove', ratio: 0.6, label: '활주로 전초 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bGkKills', type: 'kills', count: 45, label: '적 45기 처치', reward: { commanderExp: 220, frontierData: 34 } },
  ],
  rewards: {
    commanderExp: 2850,
    frontierData: 420,
    firstClearBonus: { commanderExp: 1400, frontierData: 260 },
  },
};

export default mission;
