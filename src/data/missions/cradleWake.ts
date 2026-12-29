import type { MissionDef } from '../../engine/types';

/**
 * 6장 첫 작전 (4.24): 깨어난 요람. 하늘문이 닫히자 남쪽 사막 밑에서 첫 개척선의 관리 지능이 깨어난다.
 * 이번 장의 적은 기지를 노린다: 굴착 돌격기는 병력을 지나쳐 곧장 기지로 달려들고, 뒤(남서쪽)에서도 온다.
 */
const mission: MissionDef = {
  id: 'cradleWake',
  name: '깨어난 요람',
  chapter: 6,
  /** 뒤 장일수록 어렵게 (5장 첫 작전 0.5/0.35 보다 조금 위) */
  enemyBoost: { hp: 0.6, damage: 0.42 },
  briefing:
    '하늘문이 닫힌 지 사흘, 남쪽 사막 밑에서 새 신호가 올라왔다. 이 행성에 처음 내린 개척선 「요람호」의 관리 지능 「요람」이다. 요람은 우리 기지를 배를 갉아먹는 침입자로 본다. 추락 신호기 둘을 빼앗아 요람의 눈을 가리고, 첫 돌격을 버틴 뒤 송신탑을 무너뜨려라.',
  notes: [
    '굴착 돌격기는 병력을 지나쳐 곧장 기지로 달려든다. 기지 앞에 막아설 병력을 꼭 남겨 둬라.',
    '뒤쪽 모래 골짜기도 비어 있지 않다.',
  ],
  order: 19,
  recommendedLevel: 10,
  startResources: { alloy: 370, ether: 135 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2800,
    height: 1600,
    terrain: {
      contourSeed: 6161,
      biome: 'dust',
      blockers: [
        [{ x: 820, y: 560 }, { x: 980, y: 540 }, { x: 1000, y: 760 }, { x: 840, y: 780 }],
        [{ x: 1650, y: 250 }, { x: 1830, y: 230 }, { x: 1850, y: 470 }, { x: 1670, y: 490 }],
        [{ x: 1650, y: 1110 }, { x: 1830, y: 1090 }, { x: 1850, y: 1330 }, { x: 1670, y: 1350 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 300, y: 760 }, radius: 100, label: '사막 전진 기지', hp: 7000, turret: { damage: 60, cooldown: 0.8, range: 250 } },
      { id: 'beaconN', kind: 'relay', post: 'signal', pos: { x: 1300, y: 360 }, radius: 85, label: '북쪽 추락 신호기', captureTime: 14,
        garrison: [{ unitId: 'en_hullguard', count: 3 }, { unitId: 'en_rammer', count: 2 }, { unitId: 'en_infantry', count: 4 }] },
      { id: 'beaconS', kind: 'relay', post: 'signal', pos: { x: 1300, y: 1240 }, radius: 85, label: '남쪽 추락 신호기', captureTime: 14,
        garrison: [{ unitId: 'en_hullguard', count: 2 }, { unitId: 'en_artillery', count: 2 }, { unitId: 'en_infantry', count: 4 }] },
      { id: 'mast', kind: 'core', look: 'mast', pos: { x: 2480, y: 800 }, radius: 100, label: '요람 송신탑', hp: 8200,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_hullguard', count: 3 }, { unitId: 'en_artillery', count: 2 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 300 }, radius: 60, label: '모래 밑 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1240 }, radius: 60, label: '선체 조각 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1400, y: 800 }, radius: 60, label: '추락 흔적 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'spE', kind: 'spawn', pos: { x: 2740, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2700, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2700, y: 1520 }, radius: 50, direction: 'southEast' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1540 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'beaconN', label: '북쪽 추락 신호기 빼앗기' },
    { id: 'capS', type: 'capture', pointId: 'beaconS', label: '남쪽 추락 신호기 빼앗기' },
    { id: 'hold', type: 'holdOut', duration: 150, label: '요람의 첫 돌격 버티기' },
    { id: 'raze', type: 'destroy', pointId: 'mast', label: '요람 송신탑 무너뜨리기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '사막 전진 기지를 지켜라' },
  ],
  waves: [
    { id: 'c01', label: '굴착기 정찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_rammer', count: 4, spawnInterval: 1 }, { unitId: 'en_infantry', count: 5, spawnInterval: 0.6 }] },
    { id: 'c02', label: '모래 골짜기의 굴착기', trigger: { type: 'time', at: 170 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_hullguard', count: 2, spawnInterval: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 1.1 }] },
    { id: 'c03', label: '신호기 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 25 }, spawnPointId: 'spNE', targetPointId: 'beaconN', warningLead: 16,
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.5 }] },
    { id: 'c04', label: '기지를 노리는 행렬', trigger: { type: 'time', at: 310 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 20, tactic: 'flank',
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 1 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.5 }] },
    { id: 'c05', label: '첫 돌격 — 정면', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 40 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_rammer', count: 4, spawnInterval: 0.9 }] },
    { id: 'c06', label: '첫 돌격 — 뒤', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 105 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 1 }, { unitId: 'en_infantry', count: 4, spawnInterval: 0.5 }] },
    { id: 'c07', label: '얇은 쪽을 찌르는 무리', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 145 }, spawnPointId: 'spNE', targetPointId: 'beaconN', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'en_hullguard', count: 3, spawnInterval: 1 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.5 }] },
    { id: 'c08', label: '송신탑의 마지막 굴착기', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 35 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 0.9 }] },
    { id: 'c09', label: '모래 골짜기의 둘째 행렬', trigger: { type: 'time', at: 400 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_hullguard', count: 2, spawnInterval: 1 }, { unitId: 'en_rammer', count: 5, spawnInterval: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '이 신호… 노래가 아니에요. 사람 목소리예요. 아주 오래된, 우리 쪽 말이요.' },
    { id: 'r2', trigger: { type: 'time', at: 52 }, who: '벡스', text: '저 굴착기들, 우리 병력은 쳐다보지도 않아요! 기지로 곧장 갑니다. 앞을 막아야 멈춰요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'time', at: 172 }, who: '관제', text: '남서쪽 모래 골짜기, 기지 뒤입니다! 굴착기가 들어옵니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '요람', text: '침입자 확인. 선체 보호 절차를 시작합니다. 갉아먹는 것은 모두 떼어 냅니다.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 3 }, who: '룩', text: '첫 돌격은 넘겼습니다. 이제 송신탑입니다. 동쪽 끝.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '하늘문이 닫힌 지 사흘. 남쪽 사막 밑에서 새 신호가 올라왔습니다. 이번엔 증폭된 노래가 아니라 호출 부호입니다.' },
      { who: '하나', text: '「요람호」… 이 행성에 처음 내린 개척선 이름이에요. 그 배의 관리 지능이 아직 살아 있었어요.' },
      { who: '룩', text: '1장의 잔해 군단도 처음 개척 기지의 기계였죠. 주인이 따로 있었던 겁니다.' },
      { who: '관제', text: '요람은 우리를 승무원이 아니라 침입자로 봅니다. 이번엔 기지를 직접 노릴 겁니다. 방비를 단단히.' },
    ],
    outro: [
      { who: '요람', text: '송신 장치 손상. …침입자는 승무원 명부에 없습니다. 선체 보호를 계속합니다.' },
      { who: '하나', text: '명부에 없다고요? 우리가 늦게 왔을 뿐인데… 요람은 처음 사람들을 아직 기다리고 있어요.' },
      { who: '관제', text: '요람호 격납고에서 굴착기를 계속 찍어 내고 있습니다. 다음은 그 격납고입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bWakeFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 150, frontierData: 26 } },
    { id: 'bWakeBase', type: 'baseHpAbove', ratio: 0.6, label: '전진 기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 130, frontierData: 22 } },
    { id: 'bWakeKills', type: 'kills', count: 60, label: '적 60기 처치', reward: { commanderExp: 140, frontierData: 24 } },
  ],
  rewards: {
    commanderExp: 1120,
    frontierData: 165,
    firstClearBonus: { commanderExp: 600, frontierData: 105 },
  },
};

export default mission;
