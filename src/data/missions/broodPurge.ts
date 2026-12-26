import type { MissionDef } from '../../engine/types';

/** 4장 두 번째 작전: 빙해 건너편 알집 셋을 태운다. 알집은 살아 있는 동안 유충을 계속 낳는다 */
const mission: MissionDef = {
  id: 'broodPurge',
  name: '알집 소각',
  chapter: 4,
  /** (4.21.1) 뒤 장일수록 어렵게: 연구 없이 봇 승률 60~85%, 연구를 다 하면 거의 이김 */
  markedWaveGap: 45,
  enemyBoost: { hp: 0.4, damage: 0.3 },
  briefing:
    '바다 건너편 얼음 동굴에 허기 무리의 알집 셋이 있다. 알집은 살아 있는 동안 무리를 계속 낳는다. 모두 태워라. 알집 군주는 느리지만 유충을 낳으며 멀리 내려친다. 군주가 알집 곁을 지키기 전에 서둘러라.',
  order: 12,
  recommendedLevel: 10,
  startResources: { alloy: 360, ether: 130 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2800,
    height: 1600,
    terrain: {
      contourSeed: 5522,
      biome: 'ice',
      blockers: [
        [{ x: 1000, y: 560 }, { x: 1160, y: 540 }, { x: 1180, y: 1040 }, { x: 1020, y: 1060 }],
        [{ x: 1750, y: 120 }, { x: 1920, y: 100 }, { x: 1940, y: 380 }, { x: 1770, y: 400 }],
        [{ x: 1750, y: 1200 }, { x: 1920, y: 1180 }, { x: 1940, y: 1480 }, { x: 1770, y: 1500 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 800 }, radius: 100, label: '빙해 교두보', hp: 5400, turret: { damage: 34, cooldown: 0.8, range: 250 } },
      { id: 'nestN', kind: 'core', look: 'hive', pos: { x: 1500, y: 300 }, radius: 85, label: '북쪽 알집', hp: 8500,
        garrison: [{ unitId: 'en_maw', count: 1 }, { unitId: 'en_siphon', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'nestS', kind: 'core', look: 'hive', pos: { x: 1500, y: 1300 }, radius: 85, label: '남쪽 알집', hp: 8500,
        garrison: [{ unitId: 'en_maw', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'nestE', kind: 'core', look: 'hive', pos: { x: 2350, y: 800 }, radius: 95, label: '어미 알집', hp: 13000,
        garrison: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 2 }, { unitId: 'en_siphon', count: 3 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 380 }, radius: 60, label: '얼음 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1220 }, radius: 60, label: '언 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1400, y: 800 }, radius: 60, label: '빙하 틈 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'spE', kind: 'spawn', pos: { x: 2740, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spN', kind: 'spawn', pos: { x: 1500, y: 120 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1500, y: 1480 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'burnN', type: 'destroy', pointId: 'nestN', label: '북쪽 알집 태우기' },
    { id: 'burnS', type: 'destroy', pointId: 'nestS', label: '남쪽 알집 태우기' },
    { id: 'burnE', type: 'destroy', pointId: 'nestE', label: '어미 알집 태우기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '빙해 교두보를 지켜라' },
  ],
  waves: [
    { id: 'p01', label: '알집의 첫 무리', trigger: { type: 'time', at: 40 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'p02', label: '남쪽 무리', trigger: { type: 'time', at: 120 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 2 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'p03', label: '촉수 행렬', trigger: { type: 'time', at: 210 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_siphon', count: 4, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'p04', label: '알집의 비명', trigger: { type: 'afterObjective', objectiveId: 'burnN', delay: 10 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'p05', label: '두 번째 비명', trigger: { type: 'afterObjective', objectiveId: 'burnS', delay: 10 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'p06', label: '굶주린 행진', trigger: { type: 'time', at: 360 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'p07', label: '어미의 부름', trigger: { type: 'time', at: 500 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '벡스', text: '알집 표면이 숨을 쉽니다. 가까이 갈수록 기온이 떨어져요.' },
    { id: 'r2', trigger: { type: 'time', at: 45 }, who: '룩', text: '알집이 살아 있는 한 무리는 끝이 없습니다. 막기만 하지 말고 밀고 들어가세요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'burnN', delay: 2 }, who: '하나', text: '하나 탔어요! 남은 알집들이 더 크게 울어요. 반격이 거세질 거예요.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'burnS', delay: 2 }, who: '관제', text: '어미 알집만 남았습니다. 알집 군주가 곁을 지킵니다. 군주가 낳는 유충부터 정리하고 들어가십시오.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '빙해 건너편에서 열 신호 셋. 알집입니다. 허기 무리가 거기서 태어납니다.' },
      { who: '벡스', text: '태우면 됩니다. 얼음 위에서 불 피우는 건 처음이지만요.' },
    ],
    outro: [
      { who: '하나', text: '알집이 다 탔어요. 그런데… 어미 알집 밑에 길이 있어요. 아주 깊이, 바다 밑바닥까지.' },
      { who: '관제', text: '바닥에서 큰 열 신호 하나가 천천히 올라오고 있습니다. 무리의 주인일 겁니다.' },
      { who: '룩', text: '파수대가 왜 그렇게 문을 지켰는지 이제 알겠군요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bPurgeFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bPurgeBase', type: 'baseHpAbove', ratio: 0.6, label: '교두보 내구도 60% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bPurgeNodes', type: 'holdPoints', pointIds: ['alloyW', 'etherW', 'alloyC'], label: '광맥·에테르 3곳 동시 확보', reward: { commanderExp: 100, frontierData: 15 } },
  ],
  rewards: {
    commanderExp: 1040,
    frontierData: 150,
    firstClearBonus: { commanderExp: 560, frontierData: 100 },
  },
};

export default mission;
