import type { MissionDef } from '../../engine/types';

/**
 * 18장 둘째 작전 (5.46): 등불 수레. 모은 빛을 등불에 담아 해의 제단까지 나른다(호송).
 * 큰길 곁의 거울탑 둘을 켜면 빛길이 수레 길을 가로질러 수레 곁의 병력이 회복한다. 북쪽 옛 문(벽)을 부수면 앞질러 갈 수 있다.
 * 이야기 기준: docs/story/phase4-ch17-20.md
 */
const mission: MissionDef = {
  id: 'emberCart',
  name: '등불 수레',
  chapter: 18,
  order: 58,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  daylight: 0.08,
  briefing:
    '거울탑이 모은 빛을 커다란 등불에 담았다. 이 빛을 동쪽 끝 해의 제단까지 실어 가야 한다. 헬리아가 할머니께 배운 길 노래가 곧 길 안내다.',
  notes: [
    '수레는 곁에 내 병력이 있어야 움직이고, 가까이 적이 있으면 멈춰 선다.',
    '큰길 곁의 거울탑 둘을 켜면 도시가 밝아지고 빛길이 수레 길을 가로지른다.',
    '등불이 꺼지면 작전 실패다.',
  ],
  startResources: { alloy: 620, ether: 280 },
  baseAlloyPerSecond: 11,
  baseEtherPerSecond: 1.4,
  map: {
    width: 3200,
    height: 1600,
    terrain: {
      contourSeed: 1858,
      biome: 'suncity',
      blockers: [
        [{ x: 620, y: 400 }, { x: 860, y: 400 }, { x: 860, y: 620 }, { x: 620, y: 620 }],
        [{ x: 620, y: 1000 }, { x: 830, y: 1000 }, { x: 830, y: 1190 }, { x: 620, y: 1190 }],
        [{ x: 1500, y: 560 }, { x: 1700, y: 560 }, { x: 1700, y: 740 }, { x: 1500, y: 740 }],
        [{ x: 1480, y: 1130 }, { x: 1680, y: 1130 }, { x: 1680, y: 1300 }, { x: 1480, y: 1300 }],
        // 옛 안쪽 성벽: 북쪽 문은 막혔고(부술 수 있다), 큰길은 남쪽 문으로 지난다
        [{ x: 2080, y: 60 }, { x: 2200, y: 60 }, { x: 2200, y: 330 }, { x: 2080, y: 330 }],
        [{ x: 2080, y: 520 }, { x: 2200, y: 520 }, { x: 2200, y: 790 }, { x: 2080, y: 790 }],
        [{ x: 2080, y: 1090 }, { x: 2200, y: 1090 }, { x: 2200, y: 1400 }, { x: 2080, y: 1400 }],
      ],
      gates: [
        { id: 'oldGate', kind: 'wall', pointId: 'gatePt', poly: [{ x: 2095, y: 320 }, { x: 2185, y: 320 }, { x: 2185, y: 530 }, { x: 2095, y: 530 }] },
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 250, y: 800 }, radius: 100, label: '광장 진지', hp: 13000, turret: { damage: 74, cooldown: 0.8, range: 300 } },
      { id: 'cvStart', kind: 'waypoint', pos: { x: 440, y: 820 }, radius: 40, label: '등불 수레' },
      { id: 'cross1', kind: 'relay', post: 'gate', pos: { x: 1000, y: 850 }, radius: 70, label: '첫 네거리', captureTime: 8,
        garrison: [{ unitId: 'en_hollowGuard', count: 3 }, { unitId: 'en_hollowArcher', count: 3 }] },
      { id: 'cvW1', kind: 'waypoint', pos: { x: 1560, y: 930 }, radius: 40 },
      { id: 'cross2', kind: 'relay', post: 'gate', pos: { x: 1900, y: 940 }, radius: 70, label: '성문 앞 네거리', captureTime: 10,
        garrison: [{ unitId: 'en_hollowGuard', count: 4 }, { unitId: 'en_hollowArcher', count: 4 }, { unitId: 'en_hollowRider', count: 1 }] },
      { id: 'cvW2', kind: 'waypoint', pos: { x: 2320, y: 930 }, radius: 40 },
      { id: 'altar', kind: 'waypoint', prop: 'deadSun', pos: { x: 2830, y: 800 }, radius: 130, label: '해의 제단' },
      { id: 'mirrorN', kind: 'relic', relic: 'mirror', links: ['mirrorS'], pos: { x: 1280, y: 420 }, radius: 75, label: '북쪽 거울탑', captureTime: 13,
        garrison: [{ unitId: 'en_hollowGuard', count: 2 }, { unitId: 'en_hollowArcher', count: 3 }, { unitId: 'en_siphon', count: 2 }] },
      { id: 'mirrorS', kind: 'relic', relic: 'mirror', pos: { x: 1280, y: 1260 }, radius: 75, label: '남쪽 거울탑', captureTime: 13,
        garrison: [{ unitId: 'en_hollowGuard', count: 3 }, { unitId: 'en_hollowRider', count: 1 }] },
      { id: 'gatePt', kind: 'waypoint', pos: { x: 2140, y: 425 }, radius: 80, label: '막힌 북쪽 문', hp: 9000 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 540, y: 250 }, radius: 60, label: '무너진 공방', captureTime: 6, alloyPerSecond: 2.7 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 540, y: 1360 }, radius: 60, label: '마른 우물', captureTime: 6, etherPerSecond: 1.8 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1800, y: 260 }, radius: 60, label: '빛 저장고', captureTime: 9, etherPerSecond: 2.2 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1860, y: 1390 }, radius: 60, label: '거울 창고', captureTime: 9, alloyPerSecond: 3.1 },
      { id: 'spN', kind: 'spawn', pos: { x: 1550, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1300, y: 1540 }, radius: 50, direction: 'south' },
      { id: 'spE', kind: 'spawn', pos: { x: 2620, y: 1530 }, radius: 50, direction: 'southEast' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2620, y: 70 }, radius: 50, direction: 'northEast' },
    ],
    paths: [{ id: 'road', points: ['cvStart', 'cross1', 'cvW1', 'cross2', 'cvW2', 'altar'] }],
  },
  convoy: { unitId: 'cv_lantern', pathId: 'road', speed: 15 },
  objectives: [
    { id: 'escort', type: 'escort', label: '등불 수레를 해의 제단까지 호송' },
    { id: 'light', type: 'holdOut', duration: 120, label: '등불을 제단에 옮기는 동안 지키기' },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '광장 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 360, ether: 170, label: '광장 보급' },
    { id: 's2', trigger: { type: 'time', at: 280 }, alloy: 420, ether: 180, label: '뒤따라온 보급' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 3 }, alloy: 500, ether: 220, label: '제단 앞 보급' },
  ],
  waves: [
    { id: 'c1', label: '큰길의 순찰대', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'cross1', warningLead: 15,
      groups: [{ unitId: 'en_hollowGuard', count: 3, spawnInterval: 0.8 }, { unitId: 'en_hollowArcher', count: 3, spawnInterval: 0.6 }] },
    { id: 'c2', label: '빛 냄새를 맡은 허기', trigger: { type: 'time', at: 130 }, spawnPointId: 'spS', targetPointId: 'cross1', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.2 }] },
    { id: 'c3', label: '수레를 노리는 기병', trigger: { type: 'time', at: 210 }, spawnPointId: 'spN', targetPointId: 'cvW1', warningLead: 15, tactic: 'flank',
      groups: [{ unitId: 'en_hollowRider', count: 3, spawnInterval: 1 }, { unitId: 'en_hollowArcher', count: 3, spawnInterval: 0.6 }] },
    { id: 'c4', label: '광장을 되찾으려는 행렬', trigger: { type: 'time', at: 290 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_hollowGuard', count: 4, spawnInterval: 0.7 }, { unitId: 'en_hollowRider', count: 2, spawnInterval: 1.2 }] },
    { id: 'c5', label: '성문 앞 대열', trigger: { type: 'time', at: 370 }, spawnPointId: 'spE', targetPointId: 'cvW2', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'en_hollowGuard', count: 5, spawnInterval: 0.7 }, { unitId: 'en_hollowArcher', count: 4, spawnInterval: 0.6 }] },
    { id: 'c6', label: '추위에 떠는 손', trigger: { type: 'time', at: 460 }, spawnPointId: 'spNE', targetPointId: 'cvW2', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 0.8 }] },
    { id: 'c7', label: '제단으로 모이는 갑옷', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 12 }, spawnPointId: 'spE', targetPointId: 'altar', warningLead: 12,
      groups: [{ unitId: 'en_hollowGuard', count: 6, spawnInterval: 0.6 }, { unitId: 'en_hollowArcher', count: 4, spawnInterval: 0.5 }] },
    { id: 'c8', label: '빛을 달라는 손', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 50 }, spawnPointId: 'spNE', targetPointId: 'altar', warningLead: 14,
      groups: [{ unitId: 'en_grasp', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'c9', label: '마지막 기병대', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 80 }, spawnPointId: 'spE', targetPointId: 'altar', warningLead: 14,
      groups: [{ unitId: 'en_hollowRider', count: 4, spawnInterval: 0.9 }, { unitId: 'en_hollowGuard', count: 4, spawnInterval: 0.6 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '수레는 호위가 곁에 있어야 움직이고, 가까이 적이 있으면 멈춥니다. 앞길을 먼저 치우십시오.' },
    { id: 'r2', trigger: { type: 'time', at: 34 }, who: '헬리아', text: '「시장을 지나 두 번째 네거리, 성문은 아래로 들라.」 할머니 노래가 여기 길이었구려.' },
    { id: 'r3', trigger: { type: 'time', at: 150 }, who: '벡스', text: '양쪽 거울탑을 다 켜면 빛길이 수레 길을 가로지릅니다. 거기서 싸우면 상처가 아뭅니다.' },
    { id: 'r4', trigger: { type: 'time', at: 474 }, who: '아귀', text: '…따뜻해. …그거, 따뜻해. …돌려줘.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'time', at: 482 }, who: '하나', text: '등불을 보고 하는 말이에요. 먹겠다는 게 아니라… 돌려 달래요. 왜 자꾸 돌려 달라고 하죠?' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 3 }, who: '관제', text: '제단 도착. 등불을 옮기는 데 120초. 지켜 주십시오.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '모르간', text: '등불 다 짰습니다. 도시 거울이 모은 빛을 여기 담았어요. 흔들지만 않으면 안 꺼집니다.' },
      { who: '벡스', text: '적이 때리면 흔들리겠네요.' },
      { who: '모르간', text: '그러니까 지켜 달라는 겁니다.' },
      { who: '녹스', text: '노래에 이르기를, 해가 어두워질 때마다 사람들이 등불을 들고 제단으로 갔느니라. 제 집의 불을 나누어 해에게 돌려주려고.' },
      { who: '하나', text: '해한테 불을 나눠 줬다고요? …좋은 사람들이었네요.' },
    ],
    outro: [
      { who: '하나', text: '저게… 해예요? 제단 위에 떠 있는 저 까만 거요?' },
      { who: '아스테르', text: '해도의 좌표와 맞소. 별이 식고 오그라들어 저만큼 남은 것이오.' },
      { who: '녹스', text: '어둠의 노래에 빠진 절이 하나 있었느니라. 이제 채우겠노라. 「해가 먼저 야위었네. 굶주림은 그다음에 왔네.」' },
      { who: '관제', text: '제단 앞에 누가 서 있습니다. 갑옷인데… 비어 있지 않습니다. 열원은 저 사람입니다.' },
      { who: '벨로', text: '……저 칼. 안다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bEcFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 310, frontierData: 54 } },
    { id: 'bEcBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 280, frontierData: 48 } },
    { id: 'bEcKills', type: 'kills', count: 64, label: '적 64기 처치', reward: { commanderExp: 290, frontierData: 50 } },
  ],
  rewards: { commanderExp: 4700, frontierData: 740, firstClearBonus: { commanderExp: 2600, frontierData: 460 } },
};

export default mission;
