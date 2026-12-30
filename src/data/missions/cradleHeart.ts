import type { MissionDef } from '../../engine/types';

/**
 * 6장 마지막 작전 (4.24): 요람. 요람 본체가 걸어서 우리 본기지로 온다.
 * 동력 도관 둘 확보 → 냉동실 신호를 여는 동안 버티기(사방에서 기지로) → 요람 외피 부수기 → 요람과 호위 파성기 처치.
 * 보스는 기지로 걸어오므로 맞서 나가지 않으면 기지가 무너진다.
 */
const mission: MissionDef = {
  id: 'cradleHeart',
  name: '요람',
  chapter: 6,
  enemyBoost: { hp: 0.62, damage: 0.42 },
  briefing:
    '요람이 배 한가운데를 뜯어 다리를 달고 일어섰다. 그 안에는 이백 년 전 잠든 첫 개척민들의 냉동실이 있다. 요람은 그들을 지키려고 우리 본기지를 짓밟으러 온다. 동력 도관 둘을 잡아 냉동실 쪽으로 신호를 보내고, 신호가 닿는 동안 사방에서 몰려드는 돌격을 버텨라.',
  notes: [
    '요람의 외피 발전기를 부수면 요람이 직접 나선다.',
    '요람은 곧장 기지로 걸어온다. 나가서 막아라.',
    '긴 작전이다. 보급선이 세 번 들어온다.',
  ],
  order: 21,
  recommendedLevel: 10,
  startResources: { alloy: 400, ether: 150 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3000,
    height: 1800,
    terrain: {
      contourSeed: 6363,
      biome: 'shadow',
      blockers: [
        [{ x: 900, y: 300 }, { x: 1080, y: 280 }, { x: 1100, y: 560 }, { x: 920, y: 580 }],
        [{ x: 900, y: 1240 }, { x: 1080, y: 1220 }, { x: 1100, y: 1500 }, { x: 920, y: 1520 }],
        [{ x: 2050, y: 640 }, { x: 2200, y: 620 }, { x: 2220, y: 1160 }, { x: 2070, y: 1180 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '제7개척 본기지', hp: 6200, turret: { damage: 36, cooldown: 0.8, range: 260 } },
      { id: 'conduitN', kind: 'relay', post: 'conduit', pos: { x: 1450, y: 400 }, radius: 85, label: '북쪽 동력 도관', captureTime: 14,
        garrison: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_hullguard', count: 3 }, { unitId: 'en_rammer', count: 2 }] },
      { id: 'conduitS', kind: 'relay', post: 'conduit', pos: { x: 1450, y: 1400 }, radius: 85, label: '남쪽 동력 도관', captureTime: 14,
        garrison: [{ unitId: 'en_hullguard', count: 3 }, { unitId: 'en_artillery', count: 2 }, { unitId: 'en_mender', count: 1 }] },
      { id: 'shell', kind: 'core', look: 'generator', pos: { x: 2500, y: 900 }, radius: 105, label: '요람 외피 발전기', hp: 9000,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_hullguard', count: 4 }, { unitId: 'en_artillery', count: 2 }, { unitId: 'en_mender', count: 1 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '본기지 북쪽 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1380 }, radius: 60, label: '본기지 남쪽 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1550, y: 900 }, radius: 60, label: '요람 발자국 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2600, y: 300 }, radius: 60, label: '냉동실 냉매 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 2850, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2850, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2850, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spNW', kind: 'spawn', pos: { x: 120, y: 80 }, radius: 50, direction: 'northWest' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'conduitN', label: '북쪽 동력 도관 확보' },
    { id: 'capS', type: 'capture', pointId: 'conduitS', label: '남쪽 동력 도관 확보' },
    { id: 'signal', type: 'holdOut', duration: 240, label: '냉동실에 신호가 닿는 동안 버티기' },
    { id: 'razeShell', type: 'destroy', pointId: 'shell', label: '요람 외피 발전기 부수기' },
    { id: 'boss', type: 'intercept', waveIds: ['k10', 'k11'], maxLeaks: 99, label: '관리 지능 「요람」과 호위 파성기 처치' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '제7개척 본기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 320, ether: 90, label: '1차 보급선' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'signal', delay: 3 }, alloy: 420, ether: 130, label: '2차 보급선' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'razeShell', delay: 2 }, alloy: 450, ether: 160, label: '결전 보급선' },
  ],
  waves: [
    { id: 'k01', label: '앞서 온 굴착기', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_rammer', count: 4, spawnInterval: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.5 }] },
    { id: 'k02', label: '도관 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 20 }, spawnPointId: 'spNE', targetPointId: 'conduitN', warningLead: 16,
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.5 }] },
    { id: 'k03', label: '신호 — 북서쪽 굴착기', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 25 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_rammer', count: 4, spawnInterval: 1 }] },
    { id: 'k04', label: '신호 — 정면 행렬', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 70 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 0.9 }] },
    { id: 'k05', label: '신호 — 도관을 끊는 무리', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 120 }, spawnPointId: 'spSE', targetPointId: 'conduitS', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 3, spawnInterval: 1 }, { unitId: 'en_mender', count: 1 }] },
    { id: 'k06', label: '신호 — 남서쪽 굴착기', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 170 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_rammer', count: 5, spawnInterval: 1 }, { unitId: 'en_hullguard', count: 1 }] },
    { id: 'k07', label: '신호 — 옆구리 행렬', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 215 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 0.9 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.5 }] },
    { id: 'k08', label: '외피 수비대', trigger: { type: 'afterObjective', objectiveId: 'signal', delay: 40 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_hullguard', count: 4, spawnInterval: 1 }, { unitId: 'en_mender', count: 2, spawnInterval: 1 }, { unitId: 'en_rammer', count: 3, spawnInterval: 1 }] },
    { id: 'k10', label: '관리 지능 「요람」', trigger: { type: 'afterObjective', objectiveId: 'razeShell', delay: 12 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_cradle', count: 1 }, { unitId: 'en_hullguard', count: 3, spawnInterval: 1 }] },
    { id: 'k11', label: '호위 파성기 「붕괴」', trigger: { type: 'afterObjective', objectiveId: 'razeShell', delay: 110 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_juggernaut', count: 1 }, { unitId: 'en_rammer', count: 3, spawnInterval: 1 }] },
    { id: 'k12', label: '마지막 굴착 행렬', trigger: { type: 'afterObjective', objectiveId: 'razeShell', delay: 140 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_rammer', count: 5, spawnInterval: 0.9 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '이번엔 본기지입니다. 도관 둘, 신호 4분, 외피 발전기, 그리고 요람. 기지가 무너지면 끝입니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '하나', text: '도관 둘 다 잡았어요! 냉동실에 신호를 보낼게요. 4분이에요. 요람이 사방에서 막으려 할 거예요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 27 }, who: '벡스', text: '북서쪽, 기지 뒤로 굴착기! 앞만 보면 안 돼요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'signal', delay: 4 }, who: '요람', text: '냉동실에 외부 신호 수신. …승무원 생체 신호 정상. 그런데 왜 깨어나지 않습니까.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'razeShell', delay: 3 }, who: '요람', text: '외피 손상. 본체가 직접 선체 보호에 나섭니다. 침입자 거점을 제거합니다.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'razeShell', delay: 72 }, who: '룩', text: '남동쪽에서 파성기 붕괴까지! 요람은 기지로 곧장 걸어옵니다. 기지 앞에서 맞서야 해요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '요람 본체가 일어섰습니다. 냉동실을 품은 채로 우리 본기지를 향해 걷고 있습니다.' },
      { who: '하나', text: '안에 잠든 사람이 사백 명이 넘어요. 요람은 그 사람들을 이백 년 동안 혼자 지켰어요.' },
      { who: '룩', text: '그러니까 요람을 부숴도 냉동실은 지켜야 한다는 거군요. 쉬운 일이 하나도 없네요.' },
      { who: '관제', text: '도관으로 냉동실에 직접 신호를 보냅니다. 잠든 이들이 깨어나면, 요람도 더는 싸울 이유가 없을 겁니다.' },
    ],
    outro: [
      { who: '요람', text: '본체 정지. …승무원 1번 깨어남 확인. 승무원 2번, 3번… 선체 보호 임무를, 넘깁니다.' },
      { who: '하나', text: '냉동실이 열렸어요. 처음 사람들이 깨어나고 있어요. 다들 무사해요!' },
      { who: '관제', text: '6장 작전 완료. 요람호의 승무원 사백열두 명, 오늘부터 제7개척 방위대가 맞이합니다.' },
      { who: '룩', text: '이백 년 늦은 환영 인사네요. 그래도 늦은 게 안 하는 것보다는 낫죠.' },
    ],
  },
  bonusObjectives: [
    { id: 'bCradleFast', type: 'finishWithin', seconds: 1200, label: '20분 안에 승리', reward: { commanderExp: 190, frontierData: 32 } },
    { id: 'bCradleBase', type: 'baseHpAbove', ratio: 0.5, label: '본기지 내구도 50% 이상 지키며 승리', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bCradleKills', type: 'kills', count: 58, label: '적 58기 처치', reward: { commanderExp: 180, frontierData: 29 } },
  ],
  rewards: {
    commanderExp: 1950,
    frontierData: 290,
    firstClearBonus: { commanderExp: 1000, frontierData: 180 },
  },
};

export default mission;
