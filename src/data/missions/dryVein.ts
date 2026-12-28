import type { MissionDef } from '../../engine/types';

/**
 * 9장 첫 작전 (5.10, 페이즈 2 「귀환선」): 마른 광맥. 마을 광맥의 에테르 수치가 떨어진 까닭은 연합 펌프장이었다.
 * 펌프장을 되찾으면 이미 에테르를 실은 수송차 셋이 차례로 조사 기지 쪽 출구로 달아난다(추격 셋).
 * 첫 수송차 짐표에서 하나가 마을 광맥 번호를 알아보고, 마지막 수송차 잔해에서 「갈림길 계획」 서류 조각이 나온다.
 */
const mission: MissionDef = {
  id: 'dryVein',
  name: '마른 광맥',
  chapter: 9,
  markedWaveGap: 40,
  enemyBoost: { hp: 0.55, damage: 0.36 },
  briefing:
    '마을 광맥의 에테르가 마르고 있다. 광맥 위에는 허가한 적 없는 연합 펌프장이 섰다. 마을 펌프장과 북쪽 갱 펌프를 차례로 되찾고, 에테르를 싣고 달아나는 수송차를 부숴라.',
  notes: [
    '펌프를 빼앗길 때마다 이미 에테르를 실은 수송차가 조사 기지 쪽으로 달아난다. 모두 셋이다.',
    '출구(붉은 X 표시)에 닿기 전에 부숴라. 하나라도 놓치면 작전 실패다.',
  ],
  order: 30,
  recommendedLevel: 13,
  startResources: { alloy: 440, ether: 160 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 9090,
      biome: 'ash',
      blockers: [
        [{ x: 1450, y: 640 }, { x: 1600, y: 620 }, { x: 1620, y: 780 }, { x: 1470, y: 800 }],
        [{ x: 1960, y: 1140 }, { x: 2120, y: 1120 }, { x: 2140, y: 1320 }, { x: 1980, y: 1340 }],
        [{ x: 2620, y: 980 }, { x: 2770, y: 960 }, { x: 2790, y: 1110 }, { x: 2640, y: 1130 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '잠깬터', hp: 6400, turret: { damage: 38, cooldown: 0.8, range: 260 } },
      { id: 'pump', kind: 'relay', post: 'pump', pos: { x: 850, y: 1250 }, radius: 85, label: '마을 광맥 펌프장', captureTime: 12,
        garrison: [{ unitId: 'un_rifle', count: 8 }, { unitId: 'un_shield', count: 3 }, { unitId: 'un_walker', count: 1 }] },
      // 첫 수송차: 펌프장에서 남쪽 길을 따라 동쪽 출구로
      { id: 'r1a', kind: 'waypoint', pos: { x: 1000, y: 1380 }, radius: 30 },
      { id: 'r1b', kind: 'waypoint', pos: { x: 1600, y: 1560 }, radius: 30 },
      { id: 'r1c', kind: 'waypoint', pos: { x: 2300, y: 1500 }, radius: 30 },
      { id: 'r1d', kind: 'waypoint', pos: { x: 2820, y: 1240 }, radius: 30 },
      { id: 'exit1', kind: 'waypoint', pos: { x: 3150, y: 1040 }, radius: 40, label: '남동 출구' },
      // 둘째 수송차: 북쪽 갱에서 북쪽 길로
      { id: 'shaft', kind: 'relay', post: 'pump', pos: { x: 820, y: 330 }, radius: 80, label: '북쪽 갱 펌프', captureTime: 12,
        garrison: [{ unitId: 'un_rifle', count: 6 }, { unitId: 'un_shield', count: 3 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_howitzer', count: 1 }] },
      { id: 'r2a', kind: 'waypoint', pos: { x: 1050, y: 430 }, radius: 30 },
      { id: 'r2b', kind: 'waypoint', pos: { x: 1600, y: 260 }, radius: 30 },
      { id: 'r2c', kind: 'waypoint', pos: { x: 2300, y: 340 }, radius: 30 },
      { id: 'r2d', kind: 'waypoint', pos: { x: 2820, y: 600 }, radius: 30 },
      { id: 'exit2', kind: 'waypoint', pos: { x: 3150, y: 780 }, radius: 40, label: '북동 출구' },
      // 셋째 수송차: 한가운데 큰길
      { id: 'r3a', kind: 'waypoint', pos: { x: 1250, y: 900 }, radius: 30, label: '광맥 집하장' },
      { id: 'r3b', kind: 'waypoint', pos: { x: 1850, y: 950 }, radius: 30 },
      { id: 'r3c', kind: 'waypoint', pos: { x: 2450, y: 840 }, radius: 30 },
      { id: 'exit3', kind: 'waypoint', pos: { x: 3150, y: 900 }, radius: 40, label: '조사 기지 길' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 480, y: 560 }, radius: 60, label: '마을 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 520, y: 1480 }, radius: 60, label: '마른 광맥', captureTime: 6, etherPerSecond: 1 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1700, y: 1180 }, radius: 60, label: '집하장 옆 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2300, y: 620 }, radius: 60, label: '조사 기지 길 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 1500 }, radius: 50, direction: 'southEast' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1300, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1300, y: 1740 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
      { id: 'spNW', kind: 'spawn', pos: { x: 120, y: 80 }, radius: 50, direction: 'northWest' },
    ],
    paths: [
      { id: 'run1', points: ['r1a', 'r1b', 'r1c', 'r1d', 'exit1'] },
      { id: 'run2', points: ['r2a', 'r2b', 'r2c', 'r2d', 'exit2'] },
      { id: 'run3', points: ['r3a', 'r3b', 'r3c', 'exit3'] },
    ],
  },
  objectives: [
    { id: 'cap', type: 'capture', pointId: 'pump', label: '마을 광맥 펌프장 되찾기' },
    { id: 'tank1', type: 'chase', label: '남쪽 길로 달아나는 첫 수송차 부수기', unitId: 'un_tanker', pathId: 'run1', speed: 30, delay: 60, warnSeconds: 20,
      escorts: [{ unitId: 'un_rifle', count: 4 }, { unitId: 'un_shield', count: 2 }] },
    { id: 'cap2', type: 'capture', pointId: 'shaft', label: '북쪽 갱 펌프 되찾기' },
    { id: 'tank2', type: 'chase', label: '북쪽 갱을 떠난 둘째 수송차 부수기', unitId: 'un_tanker', pathId: 'run2', speed: 32, delay: 50, warnSeconds: 20,
      escorts: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_rifle', count: 4 }, { unitId: 'un_gunship', count: 2 }] },
    { id: 'tank3', type: 'chase', label: '한가운데 큰길의 마지막 수송차 부수기', unitId: 'un_tanker', pathId: 'run3', speed: 30, delay: 60, warnSeconds: 20,
      escorts: [{ unitId: 'un_walker', count: 2 }, { unitId: 'un_shield', count: 3 }, { unitId: 'un_rifle', count: 4 }] },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 5 }, alloy: 340, ether: 120, label: '마을 비축 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'tank2', delay: 3 }, alloy: 420, ether: 150, label: '되찾은 에테르' },
  ],
  waves: [
    { id: 'd01', label: '펌프장 순찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }] },
    { id: 'd02', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 35 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    { id: 'd03', label: '펌프장 회수대', trigger: { type: 'afterObjective', objectiveId: 'tank1', delay: 8 }, spawnPointId: 'spS', targetPointId: 'pump', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_howitzer', count: 1 }] },
    { id: 'd03b', label: '갱을 지키는 증원', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 12 }, spawnPointId: 'spN', targetPointId: 'shaft', warningLead: 14,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'd04', label: '목마른 군체', trigger: { type: 'afterObjective', objectiveId: 'tank1', delay: 75 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
    { id: 'd05', label: '본대 정규 중대', trigger: { type: 'afterObjective', objectiveId: 'tank2', delay: 20 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_howitzer', count: 1, spawnInterval: 1.2 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'd06', label: '기지 뒤 분대', trigger: { type: 'afterObjective', objectiveId: 'tank2', delay: 85 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_gunship', count: 2, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '오텔', text: '방위대는 본대 보급로에서 물러나십시오. 그 펌프장은 정식 조사 시설입니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, who: '하나', text: '펌프장 되찾았어요! 어, 남쪽 길에서 짐을 다 실은 차가 시동을 걸어요. 곧 달아나요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'tank1', delay: 3 }, who: '하나', text: '수송차 짐표 좀 보세요. 「제7 광맥 3번 갱」… 우리 마을 광맥 번호예요!' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'tank1', delay: 10 }, who: '룩', text: '조사에 쓴다던 에테르가 우리 마을 것이었군요. 참 꼼꼼한 조사네요.' },
    { id: 'r4b', trigger: { type: 'afterObjective', objectiveId: 'tank1', delay: 18 }, who: '관제', text: '북쪽 갱에도 연합 펌프가 돌고 있습니다. 그쪽에서도 짐을 싣는 중입니다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'tank1', delay: 53 }, who: '셀린', text: '군체가 와요! 땅이 마르니까 아이들도 목이 마른가 봐요. 화난 게 아니라 아픈 거예요.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'tank2', delay: 3 }, who: '벡스', text: '둘째도 세웠다! 남은 건 한가운데 큰길로 빠지는 놈. 호위가 두꺼워요.' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '마을 광맥 수치가 또 떨어졌어요. 그런데 밤마다 광맥 쪽으로 연합 차가 드나들어요.' },
      { who: '관제', text: '광맥 위에 연합 펌프장이 섰습니다. 우리가 허가한 적 없는 시설입니다.' },
      { who: '룩', text: '조사 기지에 펌프라. 조사를 참 목마르게 하시는군요.' },
      { who: '벡스', text: '펌프부터 뺏고, 달아나는 차는 다 세운다. 간단하네.' },
      { who: '관제', text: '펌프장을 되찾으십시오. 수송차가 출발하면 출구에 닿기 전에 부수십시오.' },
    ],
    outro: [
      { who: '관제', text: '수송차 셋 모두 정지. 실린 에테르는 마을로 돌려보냅니다.' },
      { who: '하나', text: '마지막 차에서 서류가 나왔어요. 거의 다 탔는데 한 줄이 남았어요. 「갈림길 계획 — 흡입 1단계 정상 가동」.' },
      { who: '룩', text: '「1단계」라. 2단계도 있다는 말이군요.' },
      { who: '모르간', text: '그 흡입이 뭔지 알 것 같아요. 북쪽 공사장 도면, 제가 한 장 베껴 뒀거든요. 원본이 필요해요.' },
      { who: '관제', text: '9장 첫 작전 완료. 다음 목표는 조사 기지 외곽 기록실입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bDvFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bDvBase', type: 'baseHpAbove', ratio: 0.6, label: '잠깬터 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 190, frontierData: 30 } },
    { id: 'bDvHold', type: 'holdPoints', pointIds: ['pump', 'etherE'], label: '펌프장과 조사 기지 길 에테르를 동시에 쥐기', reward: { commanderExp: 170, frontierData: 28 } },
  ],
  rewards: {
    commanderExp: 2500,
    frontierData: 370,
    firstClearBonus: { commanderExp: 1250, frontierData: 230 },
  },
};

export default mission;
