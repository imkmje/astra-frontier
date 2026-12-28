import type { MissionDef } from '../../engine/types';

/**
 * 8장 마지막 작전 (5.0): 첫 포성. 연합 함대가 고리 둘레의 군체 둥지를 궤도 포격으로 「정리」하려 한다.
 * 셀린이 둥지 앞을 막아서고, 방위대가 둥지를 지키자 포격이 방위대 위에도 떨어진다. 연합 강하대가 내려와 길을 비키라 한다.
 * 처음으로 같은 사람 군대(연합 본대)와 싸운다. 끝에 연합이 궤도에서 강하 요새 「교두보」를 떨어뜨린다.
 * 새 규칙: 궤도 포격 예고(붉은 원 → 몇 초 뒤 착탄). 궤도 관측병이 살아 있으면 더 자주, 궤도 레이더를 쥐면 예고가 길어진다.
 */
const mission: MissionDef = {
  id: 'firstSalvo',
  name: '첫 포성',
  chapter: 8,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.5, damage: 0.3 },
  briefing:
    '연합 함대가 군체 둥지를 궤도 포격으로 쓸어버리려 한다. 셀린이 둥지 앞을 막아섰다. 둥지 앞 언덕을 쥐고 버텨라. 끝까지 버티면 연합은 더 큰 것을 내려보낼 것이다.',
  notes: [
    '하늘에서 붉은 원이 내려오면 몇 초 뒤 그 자리에 포탄이 떨어진다. 흩어져 피하라.',
    '궤도 관측병을 먼저 잡으면 포격이 뜸해지고, 궤도 레이더를 쥐면 예고가 길어진다.',
  ],
  order: 27,
  recommendedLevel: 12,
  startResources: { alloy: 440, ether: 160 },
  baseAlloyPerSecond: 7,
  orbitalStrike: { start: 45, interval: 24, radius: 95, damage: 170, warn: 4, spotterUnitId: 'un_spotter', spotterMul: 0.55 },
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 8282,
      biome: 'ice',
      blockers: [
        [{ x: 1250, y: 300 }, { x: 1430, y: 280 }, { x: 1450, y: 600 }, { x: 1270, y: 620 }],
        [{ x: 1250, y: 1200 }, { x: 1430, y: 1180 }, { x: 1450, y: 1500 }, { x: 1270, y: 1520 }],
        [{ x: 2250, y: 700 }, { x: 2420, y: 680 }, { x: 2440, y: 1100 }, { x: 2270, y: 1120 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 북부 전초', hp: 7800, turret: { damage: 50, cooldown: 0.8, range: 280 } },
      { id: 'nest', kind: 'relay', post: 'outpost', pos: { x: 1200, y: 900 }, radius: 95, label: '군체 둥지 앞 언덕', captureTime: 12,
        garrison: [{ unitId: 'un_rifle', count: 8 }, { unitId: 'un_spotter', count: 1 }, { unitId: 'un_walker', count: 1 }] },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 1900, y: 250 }, radius: 75, label: '연합 궤도 레이더', captureTime: 12 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 380 }, radius: 60, label: '얼음 밑 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1420 }, radius: 60, label: '둥지 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1800, y: 1500 }, radius: 60, label: '빙원 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2700, y: 300 }, radius: 60, label: '착륙장 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'lz', kind: 'spawn', pos: { x: 3050, y: 900 }, radius: 70, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 900, y: 60 }, radius: 50, direction: 'north' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap', type: 'capture', pointId: 'nest', label: '군체 둥지 앞 언덕 쥐기' },
    { id: 'hold', type: 'holdOut', duration: 200, label: '궤도 포격과 연합 강하대를 버티기' },
    { id: 'boss', type: 'intercept', waveIds: ['f09'], maxLeaks: 99, label: '강하 요새 「교두보」 쓰러뜨리기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 북부 전초를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 5 }, alloy: 320, ether: 110, label: '잠깬터 긴급 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 3 }, alloy: 480, ether: 170, label: '결전 보급' },
  ],
  waves: [
    { id: 'f01', label: '연합 강하대 선두', trigger: { type: 'time', at: 50 }, spawnPointId: 'lz', targetPointId: 'nest', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f02', label: '돌격 보행기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 20 }, spawnPointId: 'lz', targetPointId: 'nest', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'f03', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 65 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    { id: 'f04', label: '자주 포대 진지', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 100 }, spawnPointId: 'spSE', targetPointId: 'nest', warningLead: 18,
      groups: [{ unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f05', label: '전초를 노리는 분대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 140 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_walker', count: 1 }] },
    { id: 'f06', label: '본대 정규 중대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 180 }, spawnPointId: 'lz', targetPointId: 'nest', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_howitzer', count: 1, spawnInterval: 1.2 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f07', label: '양 날개 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 225 }, spawnPointId: 'spSE', targetPointId: 'nest', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    { id: 'f08', label: '요새 호위대', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 30 }, spawnPointId: 'lz', targetPointId: 'nest', warningLead: 12,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f09', label: '강하 요새 「교두보」', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 45 }, spawnPointId: 'lz', targetPointId: 'nest', warningLead: 12,
      groups: [{ unitId: 'un_bridgehead', count: 1 }] },
    { id: 'f10', label: '요새를 따라온 공격기', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 130 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }, { unitId: 'un_howitzer', count: 1, spawnInterval: 1.2 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '셀린', text: '저는 안 비켜요. 이 아이들은 하늘문이 닫힌 뒤로 한 번도 사람을 해친 적이 없어요.' },
    { id: 'r2', trigger: { type: 'time', at: 38 }, who: '오텔', text: '방위대는 포격 구역에서 물러나십시오. 경고는 한 번뿐입니다.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, who: '관제', text: '언덕 확보. 연합 강하대가 계속 내려옵니다. 붉은 원을 보면 흩어지십시오.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 100 }, who: '벡스', text: '저 관측병 보이죠? 저 녀석이 하늘에 좌표를 불러 주는 거예요. 저것부터 날려 버려요!' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 2 }, who: '하나', text: '궤도에서 뭔가 커다란 게 떨어져요! 배가 아니라… 요새예요!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 14 }, who: '세베린', text: '세베린 총독이네. 자네들 집을 뺏으려는 게 아니네. 길을 빌리려는 거지. 비켜 주게.' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '함대가 포격 좌표를 군체 둥지에 맞췄어요! 셀린 박사님이 혼자 둥지 앞으로 갔어요!' },
      { who: '오텔', text: '고리 둘레의 생물 위험은 본대 규정에 따라 정리합니다. 방위대는 물러서십시오.' },
      { who: '룩', text: '규정이라. 몇 해 늦게 온 손님이 남의 정원 나무부터 베겠다는 거군요.' },
      { who: '관제', text: '방위대는 둥지 앞 언덕을 지킵니다. 이것은 연합 본대와의 첫 교전이 될 수 있습니다. 모든 부대, 각오하십시오.' },
    ],
    outro: [
      { who: '관제', text: '「교두보」 격파. 연합 강하대가 물러납니다. 둥지는 무사합니다.' },
      { who: '셀린', text: '…고마워요. 아이들이 울음을 그쳤어요.' },
      { who: '세베린', text: '오늘은 물러나지. 하지만 고리는 조사해야 하네. 본국이 그걸 기다리고 있어.' },
      { who: '룩', text: '「기다리고 있다」. 문을 닫으러 온 사람들은 저런 말을 안 하죠.' },
      { who: '관제', text: '8장 완료. 연합 본대와의 관계가 끊겼습니다. 그리고… 마을 광맥의 에테르 수치가 떨어지고 있습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFsFast', type: 'finishWithin', seconds: 1020, label: '17분 안에 승리', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bFsBase', type: 'baseHpAbove', ratio: 0.6, label: '전초 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 180, frontierData: 28 } },
    { id: 'bFsRadar', type: 'holdPoints', pointIds: ['nest', 'relic_radar'], label: '둥지 언덕과 궤도 레이더를 동시에 쥐기', reward: { commanderExp: 160, frontierData: 26 } },
  ],
  rewards: {
    commanderExp: 2400,
    frontierData: 360,
    firstClearBonus: { commanderExp: 1200, frontierData: 220 },
  },
};

export default mission;
