import type { MissionDef } from '../../engine/types';

/**
 * 12장 첫 작전: 마지막 피난. 기함 「세베린호」가 하늘문 아래로 내려앉으며 궤도 포격이 마을(잠깬터)까지 덮는다.
 * 요람호 사람들 412명을 태운 피난 차량 행렬을 고원 정원(셀린의 군체 정원)까지 호송하고(escort),
 * 마지막으로 남은 병력을 정원 철수 지점으로 빼낸다(escape). 궤도 포격 규칙(orbitalStrike)이 내내 돈다.
 */
const mission: MissionDef = {
  id: 'lastEvac',
  name: '마지막 피난',
  chapter: 12,
  enemyBoost: { hp: 0.9, damage: 0.62 },
  briefing:
    '기함이 하늘문 아래로 내려앉으며 궤도 포격이 잠깬터까지 떨어진다. 요람호 사람들 412명을 태운 피난 차량 행렬을 고원 정원까지 호송하라. 행렬이 정원에 닿으면 남은 병력을 정원 철수 지점으로 빼내라.',
  notes: [
    '차량은 곁에 내 병력이 있어야 움직이고, 적이 가까우면 멈춘다.',
    '붉은 원이 보이면 흩어져라. 궤도 관측병을 잡으면 포격이 뜸해진다.',
    '영웅 사령관이면 사령관도 함께 빠져나가야 한다.',
  ],
  order: 39,
  recommendedLevel: 16,
  startResources: { alloy: 480, ether: 180 },
  baseAlloyPerSecond: 7,
  orbitalStrike: { start: 40, interval: 26, radius: 100, damage: 170, spotterUnitId: 'un_spotter', spotterMul: 0.6 },
  convoy: { unitId: 'cv_evac', pathId: 'road', speed: 6.5, leaveOnArrive: true },
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1271,
      biome: 'ice',
      blockers: [
        [{ x: 820, y: 300 }, { x: 990, y: 280 }, { x: 1010, y: 600 }, { x: 840, y: 620 }],
        [{ x: 1500, y: 1180 }, { x: 1670, y: 1160 }, { x: 1690, y: 1500 }, { x: 1520, y: 1520 }],
        [{ x: 2250, y: 1000 }, { x: 2420, y: 980 }, { x: 2440, y: 1300 }, { x: 2270, y: 1320 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 900 }, radius: 100, label: '잠깬터 피난소', hp: 6800, turret: { damage: 42, cooldown: 0.8, range: 270 } },
      { id: 'cvStart', kind: 'waypoint', pos: { x: 480, y: 980 }, radius: 40, label: '잠깬터 동문' },
      { id: 'pass1', kind: 'relay', post: 'outpost', pos: { x: 1150, y: 1000 }, radius: 75, label: '얼어붙은 다리목', captureTime: 10,
        garrison: [{ unitId: 'un_rifle', count: 8 }, { unitId: 'un_spotter', count: 1 }, { unitId: 'un_walker', count: 1 }] },
      { id: 'cvW1', kind: 'waypoint', pos: { x: 1550, y: 900 }, radius: 40 },
      { id: 'pass2', kind: 'relay', post: 'outpost', pos: { x: 1950, y: 720 }, radius: 75, label: '고원 오르막', captureTime: 12,
        garrison: [{ unitId: 'ug_shield', count: 2 }, { unitId: 'ug_guard', count: 6 }, { unitId: 'un_howitzer', count: 2 }, { unitId: 'un_spotter', count: 1 }] },
      { id: 'cvW2', kind: 'waypoint', pos: { x: 2400, y: 620 }, radius: 40 },
      { id: 'garden', kind: 'waypoint', pos: { x: 2800, y: 520 }, radius: 90, label: '고원 정원' },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 1250, y: 300 }, radius: 75, label: '버려진 연합 궤도 레이더', captureTime: 12 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 420 }, radius: 60, label: '마을 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1450 }, radius: 60, label: '잠깬터 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1950, y: 1500 }, radius: 60, label: '빙원 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2950, y: 1100 }, radius: 60, label: '정원 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spN', kind: 'spawn', pos: { x: 1600, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3000, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spSW', kind: 'spawn', pos: { x: 500, y: 1740 }, radius: 50, direction: 'southWest' },
    ],
    paths: [
      { id: 'road', points: ['cvStart', 'pass1', 'cvW1', 'pass2', 'cvW2', 'garden'] },
    ],
  },
  objectives: [
    { id: 'escort', type: 'escort', label: '피난 차량 행렬을 고원 정원까지 호송' },
    { id: 'out', type: 'escape', label: '남은 병력을 정원 철수 지점으로 빼내기', zone: { pos: { x: 2650, y: 300 }, radius: 130 }, timeLimit: 180, need: 8, hero: true },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터 피난소를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 240 }, alloy: 360, ether: 130, label: '로건이 모아 둔 마을 비축분' },
    { id: 'sup2', trigger: { type: 'time', at: 480 }, alloy: 420, ether: 150, label: '정원에서 보낸 결정 보급' },
  ],
  waves: [
    { id: 'e01', label: '마을로 내려온 강하대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'e02', label: '다리목 증원', trigger: { type: 'time', at: 120 }, spawnPointId: 'spSW', targetPointId: 'pass1', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'e03', label: '행렬을 노리는 공격기', trigger: { type: 'time', at: 200 }, spawnPointId: 'spN', targetPointId: 'cvW1', warningLead: 16,
      groups: [{ unitId: 'un_gunship', count: 5, spawnInterval: 0.8 }] },
    { id: 'e04', label: '피난소를 노리는 분대', trigger: { type: 'time', at: 270 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'e05', label: '오르막 포병', trigger: { type: 'time', at: 330 }, spawnPointId: 'spE', targetPointId: 'pass2', warningLead: 18,
      groups: [{ unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'e06', label: '정원으로 새어 든 굶주림', trigger: { type: 'time', at: 400 }, spawnPointId: 'spSE', targetPointId: 'cvW2', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_maw', count: 1 }, { unitId: 'en_siphon', count: 2, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'e07', label: '친위 기갑 추격대', trigger: { type: 'time', at: 470 }, spawnPointId: 'spE', targetPointId: 'garden', warningLead: 18,
      groups: [{ unitId: 'ug_lancer', count: 2, spawnInterval: 1.5 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'e08', label: '철수를 막는 강하대', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 10 }, spawnPointId: 'spN', targetPointId: 'garden', warningLead: 14, tactic: 'flank',
      groups: [{ unitId: 'ug_shield', count: 2, spawnInterval: 1 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'un_gunship', count: 3, spawnInterval: 0.8 }] },
    { id: 'e09', label: '정원을 덮치는 무리', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 50 }, spawnPointId: 'spE', targetPointId: 'garden', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }, { unitId: 'un_walker', count: 2, spawnInterval: 1.5 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '로건', text: '412명 전원 탑승 확인. 아무도 두고 가지 않는다. 행렬, 출발한다.' },
    { id: 'r2', trigger: { type: 'time', at: 42 }, who: '관제', text: '기함 강하 궤적 아래로 포격이 따라옵니다. 붉은 원을 피하십시오. 차량은 장갑이 두껍습니다.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'time', at: 150 }, who: '하나', text: '다리목 북쪽에 버려진 연합 레이더가 있어요! 저걸 잡으면 포격이 오는 게 먼저 보여요.' },
    { id: 'r4', trigger: { type: 'time', at: 300 }, who: '셀린', text: '정원 입구를 열어 두었어요. 아이들이 길을 비켜 줄 거예요. 조금만 더 와요!' },
    { id: 'r5', trigger: { type: 'time', at: 405 }, who: '셀린', text: '정원 가장자리에 굶주림이 스며들었어요… 아이들이 막고 있지만 오래는 못 버텨요!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 2 }, who: '로건', text: '마지막 차량까지 정원 안이다. 이제 너희 차례다. 철수 지점으로 와. 아무도 두고 가지 않는다.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 40 }, who: '벡스', text: '다들 뛰어요! 뒤에서 포탄이 쫓아와요!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '기함 「세베린호」 강하 개시. 강하 궤적이 잠깬터 상공을 지납니다. 궤도 포격이 마을까지 닿습니다.' },
      { who: '로건', text: '요람호 사람들을 정원으로 옮긴다. 412명. 이백 년을 자고 일어난 사람들이다. 한 사람도 다시 잃지 않는다.' },
      { who: '셀린', text: '고원 정원은 군체가 지켜요. 포격도 거기까지는 쉽게 못 닿아요. 길은 제가 열어 둘게요.' },
      { who: '하나', text: '피난 차량 행렬, 준비됐어요. 아이들이 창밖으로 손을 흔들어요…!' },
    ],
    outro: [
      { who: '관제', text: '피난 완료. 요람호 사람들 412명 전원, 고원 정원 도착.' },
      { who: '로건', text: '전원이다. 한 명도 빠짐없이. …좋아.' },
      { who: '셀린', text: '아이들이 사람들을 둘러싸고 있어요. 지켜 주려는 거예요. 정원이 이렇게 시끄러운 건 처음이에요.' },
      { who: '하나', text: '기함이 하늘문 바로 아래에 내려앉았어요. 갑판에서 뭔가 커다란 걸 내리고 있어요.' },
      { who: '관제', text: '12장 첫 작전 완료. 다음 목표, 내려앉은 기함.' },
    ],
  },
  bonusObjectives: [
    { id: 'bLeFast', type: 'finishWithin', seconds: 900, label: '15분 안에 승리', reward: { commanderExp: 230, frontierData: 38 } },
    { id: 'bLeRadar', type: 'holdPoints', pointIds: ['relic_radar', 'pass1'], label: '궤도 레이더와 다리목을 동시에 쥐기', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bLeBase', type: 'baseHpAbove', ratio: 0.5, label: '피난소 내구도 50% 이상 지키며 승리', reward: { commanderExp: 190, frontierData: 30 } },
  ],
  rewards: {
    commanderExp: 2700,
    frontierData: 420,
    firstClearBonus: { commanderExp: 1450, frontierData: 270 },
  },
};

export default mission;
