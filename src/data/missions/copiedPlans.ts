import type { MissionDef } from '../../engine/types';

/**
 * 9장 둘째 작전 (5.10): 베낀 도면. 모르간 공병대가 조사 기지 외곽 기록실에서 흡입관의 원본 도면을 빼낸다.
 * 기록 단말 둘을 쥐면(점령) 공병대가 도면을 품고 나온다. 연합 경비가 몰려오는 동안 공병대와 내 병력을
 * 남동쪽 절벽 아래 철수 지점으로 빼낸다(철수). 도면: 흡입관은 하늘문 고리의 닻을 거쳐 문 안쪽까지 이어진다.
 */
const mission: MissionDef = {
  id: 'copiedPlans',
  name: '베낀 도면',
  chapter: 9,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.75, damage: 0.45 },
  briefing:
    '모르간이 베낀 도면은 셋째 장뿐이다. 흡입관이 어디까지 이어지는지는 조사 기지 기록실의 원본에만 있다. 기록 단말 둘을 차례로 쥐고, 모르간 공병대가 원본을 내려받는 동안 버텨라. 다 받으면 공병대와 함께 남동쪽 절벽 아래로 빠져나온다.',
  notes: [
    '원본을 받고 나면 연합 경비가 사방에서 몰려온다.',
    '철수 지점(푸른 원)에 잠시 머문 병력은 수송선에 올라 전장을 떠난다. 큰 병력은 2~4기로 센다.',
    '철수에는 시간제한이 있다.',
  ],
  order: 31,
  recommendedLevel: 13,
  startResources: { alloy: 440, ether: 160 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 9191,
      biome: 'crystal',
      blockers: [
        [{ x: 1150, y: 560 }, { x: 1320, y: 540 }, { x: 1340, y: 820 }, { x: 1170, y: 840 }],
        [{ x: 2150, y: 520 }, { x: 2320, y: 500 }, { x: 2340, y: 760 }, { x: 2170, y: 780 }],
        [{ x: 1900, y: 1180 }, { x: 2060, y: 1160 }, { x: 2080, y: 1360 }, { x: 1920, y: 1380 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 전진 기지', hp: 6400, turret: { damage: 38, cooldown: 0.8, range: 260 } },
      { id: 'term1', kind: 'relay', post: 'terminal', pos: { x: 1650, y: 420 }, radius: 85, label: '북쪽 기록 단말', captureTime: 16,
        garrison: [{ unitId: 'un_rifle', count: 8 }, { unitId: 'un_shield', count: 3 }, { unitId: 'un_walker', count: 1 }] },
      { id: 'term2', kind: 'relay', post: 'terminal', pos: { x: 1650, y: 1380 }, radius: 85, label: '남쪽 기록 단말', captureTime: 16,
        garrison: [{ unitId: 'un_rifle', count: 6 }, { unitId: 'un_shield', count: 2 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_howitzer', count: 2 }] },
      { id: 'archive', kind: 'waypoint', pos: { x: 1900, y: 900 }, radius: 60, label: '외곽 기록실' },
      { id: 'lz', kind: 'waypoint', pos: { x: 2650, y: 1520 }, radius: 40, label: '철수 지점' },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 2700, y: 300 }, radius: 75, label: '연합 궤도 레이더', captureTime: 12 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 380 }, radius: 60, label: '결정 틈 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1420 }, radius: 60, label: '전진 기지 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1100, y: 1450 }, radius: 60, label: '평원 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1100, y: 250 }, radius: 60, label: '기록실 뒤 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3120, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1650, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1500, y: 1740 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap1', type: 'capture', pointId: 'term1', label: '북쪽 기록 단말 쥐기' },
    { id: 'cap2', type: 'capture', pointId: 'term2', label: '남쪽 기록 단말 쥐기' },
    { id: 'dl', type: 'holdOut', duration: 150, label: '원본 도면을 내려받는 동안 버티기' },
    { id: 'out', type: 'escape', label: '공병대와 함께 철수 지점으로 빠져나가기', zone: { pos: { x: 2650, y: 1520 }, radius: 140 }, timeLimit: 150, need: 26, hero: true },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 전진 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 5 }, alloy: 320, ether: 110, label: '공병대 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 3 }, alloy: 380, ether: 130, label: '기록실 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 2 }, alloy: 420, ether: 140, label: '철수 엄호 보급' },
  ],
  waves: [
    { id: 'e01', label: '기지 순찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }] },
    { id: 'e02', label: '단말 경비 증원', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 15 }, spawnPointId: 'spN', targetPointId: 'term1', warningLead: 15,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'e03', label: '기지를 노리는 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 55 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 4, spawnInterval: 0.4 }] },
    { id: 'e04', label: '기록실 옆 군체', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 85 }, spawnPointId: 'spS', targetPointId: 'term2', warningLead: 16,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.3 }] },
    // 내려받기: 단말을 되찾으려는 경비
    { id: 'e05', label: '기록실 탈환대', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 10 }, spawnPointId: 'spE', targetPointId: 'term2', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'e06', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 50 }, spawnPointId: 'spNE', targetPointId: 'term1', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 5, spawnInterval: 0.8 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'e07', label: '기지 뒤 습격', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 90 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'e08', label: '단말을 노리는 포대', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 120 }, spawnPointId: 'spN', targetPointId: 'term1', warningLead: 16,
      groups: [{ unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    // 철수: 기록실에서 공병대가 나오고, 경비가 철수 지점으로 몰린다
    { id: 'mrg', label: '모르간 공병대', allied: true, trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 1 }, spawnPointId: 'archive', targetPointId: 'lz', warningLead: 0,
      groups: [{ unitId: 'mrg_sapper', count: 6, spawnInterval: 0.5 }] },
    { id: 'e09', label: '철수로를 막는 경비대', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 6 }, spawnPointId: 'spSE', targetPointId: 'lz', warningLead: 10,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'e10', label: '추격 공격기', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 35 }, spawnPointId: 'spE', targetPointId: 'lz', warningLead: 12, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 6, spawnInterval: 0.8 }] },
    { id: 'e11', label: '빈 기지를 노리는 분대', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 60 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'e12', label: '본대 경비 중대', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 80 }, spawnPointId: 'spS', targetPointId: 'lz', warningLead: 14,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '오텔', text: '기록실은 출입 통제 구역입니다. 방위대가 들어오면 규정대로 대응합니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 2 }, who: '모르간', text: '첫째 단말 연결. 내려받는 중이에요. 둘째 단말도 열어야 전체가 보여요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 2 }, who: '모르간', text: '둘째 단말도 열렸어요! 원본을 내려받는 중이에요. 다 받을 때까지만 단말을 지켜 주세요!', tone: 'warn' },
    { id: 'r3b', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 1 }, who: '모르간', text: '다 받았어요! 공병대가 원본을 들고 나갑니다. 절벽 아래 철수 지점까지 엄호해 주세요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 5 }, who: '하나', text: '수송선이 절벽 아래에 내렸어요. 푸른 원에 들어오면 바로 태울게요!' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 70 }, who: '모르간', text: '내려받으면서 봤어요. 흡입관이 고리의 닻을 하나씩 거쳐서… 문 안쪽까지 들어가요.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'dl', delay: 30 }, who: '벡스', text: '경비가 사방에서 몰려와요! 늦는 사람은 업고라도 갑니다, 뛰어요!' },
  ],
  dialogue: {
    intro: [
      { who: '모르간', text: '제가 베낀 건 셋째 장뿐이에요. 흡입관이 어디까지 이어지는지는 원본에만 있어요.' },
      { who: '관제', text: '조사 기지 외곽 기록실. 기록 단말 둘을 쥐면 모르간 공병대가 원본을 빼냅니다.' },
      { who: '룩', text: '남의 집 서랍을 뒤지자는 거군요. 뭐, 우리 집 광맥을 먼저 뒤진 건 그쪽이지만.' },
      { who: '하나', text: '남동쪽 절벽 아래에 수송선을 대 둘게요. 다 같이 거기로 빠져나와요!' },
    ],
    outro: [
      { who: '모르간', text: '원본 확보. 흡입관은 조사 기지에서 출발해 하늘문 고리의 닻 일곱 개를 차례로 지나요. 그리고 문 안쪽 깊숙이 꽂혀 있어요.' },
      { who: '하나', text: '문 안쪽이요? 문은 닫혀 있잖아요. 닫힌 문 안에서 뭘 빨아들여요?' },
      { who: '관제', text: '문 너머에서 새어 나오는 에테르입니다. 그리고 지금은 우리 행성의 광맥도 함께.' },
      { who: '룩', text: '조사 기지가 아니라 빨대였군요. 아주 큰 빨대.' },
      { who: '관제', text: '9장 둘째 작전 완료. 흡입관의 심장, 굴착탑을 칩니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bCpFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bCpBase', type: 'baseHpAbove', ratio: 0.6, label: '전진 기지 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 190, frontierData: 30 } },
    { id: 'bCpHold', type: 'holdPoints', pointIds: ['term1', 'term2', 'relic_radar'], label: '기록 단말 둘과 궤도 레이더를 동시에 쥐기', reward: { commanderExp: 170, frontierData: 28 } },
  ],
  rewards: {
    commanderExp: 2550,
    frontierData: 380,
    firstClearBonus: { commanderExp: 1250, frontierData: 230 },
  },
};

export default mission;
