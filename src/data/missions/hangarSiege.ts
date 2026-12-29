import type { MissionDef } from '../../engine/types';

/**
 * 6장 둘째 작전 (4.24): 격납고 포위. 요람호의 두 격납고가 굴착 돌격기를 쉬지 않고 찍어 낸다.
 * 처음부터 기지가 포위당한 채로 시작한다 → 버티기 → 격납고 둘을 차례로 부수기 → 마지막 굴착 행렬 버티기.
 * 격납고를 늦게 부술수록 기지로 오는 돌격이 쌓인다 (시간 웨이브).
 */
const mission: MissionDef = {
  id: 'hangarSiege',
  name: '격납고 포위',
  chapter: 6,
  enemyBoost: { hp: 0.6, damage: 0.42 },
  briefing:
    '요람호는 협곡 두 갈래에 걸쳐 부서져 있다. 앞뒤 격납고가 살아 있어 굴착 돌격기를 쉬지 않고 찍어 낸다. 우리는 협곡 입구에 기지를 세우자마자 포위당했다. 먼저 첫 공세를 버틴 다음, 북쪽과 남쪽 격납고를 차례로 무너뜨려라.',
  notes: [
    '격납고를 늦게 부술수록 기지로 오는 돌격이 쌓인다.',
    '모두 끌고 나가면 빈 기지가 무너진다. 병력을 둘로 나눠 한쪽은 기지를, 한쪽은 격납고를 맡는 편이 좋다.',
  ],
  order: 20,
  recommendedLevel: 10,
  startResources: { alloy: 390, ether: 140 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2900,
    height: 1700,
    terrain: {
      contourSeed: 6262,
      biome: 'canyon',
      blockers: [
        [{ x: 900, y: 700 }, { x: 1300, y: 680 }, { x: 1320, y: 1000 }, { x: 920, y: 1020 }],
        [{ x: 1900, y: 720 }, { x: 2200, y: 700 }, { x: 2220, y: 1000 }, { x: 1920, y: 1020 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 850 }, radius: 100, label: '협곡 입구 기지', hp: 6500, turret: { damage: 55, cooldown: 0.8, range: 250 } },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 1600, y: 1450 }, radius: 75, label: '궤도 레이더', captureTime: 12 },
      { id: 'hangarN', kind: 'core', look: 'hangar', pos: { x: 2350, y: 330 }, radius: 95, label: '북쪽 격납고', hp: 8000,
        garrison: [{ unitId: 'en_hullguard', count: 3 }, { unitId: 'en_rammer', count: 3 }, { unitId: 'en_artillery', count: 2 }] },
      { id: 'hangarS', kind: 'core', look: 'hangar', pos: { x: 2350, y: 1370 }, radius: 95, label: '남쪽 격납고', hp: 8500,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_hullguard', count: 3 }, { unitId: 'en_mender', count: 1 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 380 }, radius: 60, label: '협곡 벽 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1320 }, radius: 60, label: '냉각수 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1600, y: 850 }, radius: 60, label: '갑판 조각 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1600, y: 250 }, radius: 60, label: '연료 탱크 에테르', captureTime: 10, etherPerSecond: 1.8 },
      { id: 'spN', kind: 'spawn', pos: { x: 2750, y: 250 }, radius: 55, direction: 'northEast' },
      { id: 'spS', kind: 'spawn', pos: { x: 2750, y: 1450 }, radius: 55, direction: 'southEast' },
      { id: 'spE', kind: 'spawn', pos: { x: 2820, y: 850 }, radius: 60, direction: 'east' },
      { id: 'spNW', kind: 'spawn', pos: { x: 120, y: 80 }, radius: 50, direction: 'northWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'hold1', type: 'holdOut', duration: 150, label: '첫 포위 공세 버티기' },
    { id: 'razeN', type: 'destroy', pointId: 'hangarN', label: '북쪽 격납고 무너뜨리기' },
    { id: 'razeS', type: 'destroy', pointId: 'hangarS', label: '남쪽 격납고 무너뜨리기' },
    { id: 'hold2', type: 'holdOut', duration: 90, label: '남은 굴착 행렬 막아 내기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '협곡 입구 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 3 }, alloy: 300, ether: 90, label: '포위를 뚫은 보급선' },
  ],
  waves: [
    { id: 'h01', label: '포위 — 북쪽 굴착기', trigger: { type: 'time', at: 30 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_rammer', count: 4, spawnInterval: 1 }, { unitId: 'en_infantry', count: 5, spawnInterval: 0.5 }] },
    { id: 'h02', label: '포위 — 남쪽 경비대', trigger: { type: 'time', at: 70 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 2, spawnInterval: 1 }] },
    { id: 'h03', label: '포위 — 뒤쪽 절벽길', trigger: { type: 'time', at: 105 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_hullguard', count: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 1.1 }] },
    { id: 'h03b', label: '포위 — 정면 돌격', trigger: { type: 'time', at: 130 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_hullguard', count: 2, spawnInterval: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 0.9 }] },
    { id: 'h04', label: '격납고에서 나온 행렬', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 25 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_hullguard', count: 2, spawnInterval: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 0.9 }] },
    { id: 'h05', label: '격납고를 지키는 무리', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 70 }, spawnPointId: 'spN', targetPointId: 'hangarN', warningLead: 16,
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.5 }] },
    { id: 'h06', label: '빈틈을 찌르는 굴착기', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 90 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_rammer', count: 4, spawnInterval: 0.9 }, { unitId: 'en_infantry', count: 4, spawnInterval: 0.5 }] },
    { id: 'h07', label: '뒤쪽 절벽길 둘째 행렬', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 40 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 1 }] },
    { id: 'h08', label: '남쪽 격납고의 반격', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 20 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 0.9 }, { unitId: 'en_mender', count: 1 }] },
    { id: 'h09', label: '마지막 굴착 행렬 — 정면', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 15 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 20, tactic: 'muster',
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 0.8 }] },
    { id: 'h10', label: '마지막 굴착 행렬 — 뒤', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 40 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_hullguard', count: 2, spawnInterval: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '기지를 세우자마자 둘러싸였습니다. 먼저 2분 반을 버티십시오. 북·남·동쪽, 그리고 뒤쪽 절벽길까지 봐야 합니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 107 }, who: '벡스', text: '뒤쪽 절벽길에서 굴착기! 기지 뒷문으로 파고듭니다!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 4 }, who: '룩', text: '포위가 풀렸습니다. 보급선도 왔고요. 이제 격납고입니다. 늦을수록 돌격이 쌓여요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 3 }, who: '요람', text: '북쪽 격납고 상실. 남은 격납고의 생산을 기지 방향으로 돌립니다.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 3 }, who: '하나', text: '격납고 둘 다 무너졌어요! 이미 나온 굴착기들이 마지막으로 몰려와요. 조금만 더!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '요람호의 잔해는 협곡 두 갈래에 걸쳐 있습니다. 앞뒤 격납고가 살아 있어요.' },
      { who: '벡스', text: '협곡 입구에 기지를 세우면 세 방향에서 맞게 됩니다. 뒤쪽 절벽길도 있고요. 그래도 거기밖에 자리가 없어요.' },
      { who: '룩', text: '버티기만 해서는 끝이 안 납니다. 격납고를 부숴야 돌격이 멈춥니다.' },
    ],
    outro: [
      { who: '요람', text: '생산 설비 전부 상실. …왜 승무원 호출에 응답하지 않습니까. 이백 년 동안 기다렸습니다.' },
      { who: '요람', text: '반응로만은 지킵니다. 반응로 정지 명령은 거부합니다. 이유는 기록에 없습니다. 선장님 명령입니다.' },
      { who: '하나', text: '요람은 처음 사람들이 깨어나길 기다리고 있었어요. 잠든 사람들이 들어 있는 냉동실이 배 한가운데 있대요.' },
      { who: '관제', text: '냉동실은 요람 본체 안에 있습니다. 본체가 일어섰어요. 배 한가운데를 뜯어 다리를 달고, 우리 본기지로 걸어오고 있습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bHangarFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bHangarBase', type: 'baseHpAbove', ratio: 0.5, label: '협곡 입구 기지 내구도 50% 이상 지키며 승리', reward: { commanderExp: 140, frontierData: 24 } },
    { id: 'bHangarKills', type: 'kills', count: 55, label: '적 55기 처치', reward: { commanderExp: 150, frontierData: 25 } },
  ],
  rewards: {
    commanderExp: 1160,
    frontierData: 172,
    firstClearBonus: { commanderExp: 620, frontierData: 110 },
  },
};

export default mission;
