import type { MissionDef } from '../../engine/types';

/**
 * 7장 첫 작전 (4.61): 이백 년의 진실. 깨어난 요람호 승무원 412명을 수송대에 태워 요람호에서 서쪽 본기지로 옮긴다.
 * 허기 무리는 체온을 따라오므로 사방(특히 북·남)에서 수송대 길목으로 몰려든다. 수송대 곁을 지키며 길목을 치우고,
 * 본기지에 닿으면 사람들이 다 들어갈 때까지 버틴다. 끝에 이레 선장이 이백 년 전의 진실을 말한다.
 * 출발점(요람호 임시 거점)이 내 기지라 길이 멀어질수록 기지와 수송대 사이가 벌어진다 → 병력을 나눠야 한다.
 */
const mission: MissionDef = {
  id: 'truthConvoy',
  name: '이백 년의 진실',
  chapter: 7,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.52, damage: 0.3 },
  briefing:
    '깨어난 요람호 승무원 412명을 수송대에 태워 서쪽 본기지로 옮긴다. 허기 무리는 사람의 체온을 따라 몰려온다. 길목을 치우며 함께 가고, 본기지에 닿으면 모두 들어갈 때까지 지켜라.',
  notes: [
    '수송대는 곁에 내 병력이 있어야 움직이고, 가까이 적이 있으면 멈춰 선다.',
    '뒤에 남은 요람호 거점도 잃으면 안 된다.',
  ],
  order: 22,
  recommendedLevel: 10,
  startResources: { alloy: 400, ether: 150 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1700,
    terrain: {
      contourSeed: 7070,
      biome: 'shadow',
      blockers: [
        [{ x: 2150, y: 180 }, { x: 2330, y: 160 }, { x: 2350, y: 480 }, { x: 2170, y: 500 }],
        [{ x: 1500, y: 1180 }, { x: 1680, y: 1160 }, { x: 1700, y: 1520 }, { x: 1520, y: 1540 }],
        [{ x: 800, y: 160 }, { x: 980, y: 140 }, { x: 1000, y: 460 }, { x: 820, y: 480 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 2950, y: 850 }, radius: 100, label: '요람호 임시 거점', hp: 6600, turret: { damage: 42, cooldown: 0.8, range: 250 } },
      { id: 'cvStart', kind: 'waypoint', pos: { x: 2720, y: 880 }, radius: 40, label: '냉동실 출구' },
      { id: 'gapA', kind: 'relay', post: 'outpost', pos: { x: 2250, y: 760 }, radius: 70, label: '선체 그늘 길목', captureTime: 8,
        garrison: [{ unitId: 'en_leech', count: 8 }, { unitId: 'en_siphon', count: 2 }] },
      { id: 'cvW1', kind: 'waypoint', pos: { x: 1850, y: 900 }, radius: 40 },
      { id: 'gapB', kind: 'relay', post: 'outpost', pos: { x: 1450, y: 760 }, radius: 70, label: '얼어붙은 도관 위', captureTime: 10,
        garrison: [{ unitId: 'en_maw', count: 1 }, { unitId: 'en_leech', count: 7 }, { unitId: 'en_voice', count: 1 }] },
      { id: 'cvW2', kind: 'waypoint', pos: { x: 1050, y: 900 }, radius: 40 },
      { id: 'gapC', kind: 'relay', post: 'outpost', pos: { x: 700, y: 1000 }, radius: 70, label: '본기지 앞 고개', captureTime: 10,
        garrison: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 1 }, { unitId: 'en_siphon', count: 2 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'home', kind: 'waypoint', pos: { x: 300, y: 850 }, radius: 90, label: '제7개척 본기지' },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 2700, y: 350 }, radius: 60, label: '선체 파편 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2700, y: 1350 }, radius: 60, label: '냉매 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1600, y: 380 }, radius: 60, label: '도관 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 900, y: 1400 }, radius: 60, label: '고개 아래 에테르', captureTime: 9, etherPerSecond: 1.8 },
      { id: 'spN', kind: 'spawn', pos: { x: 1700, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 2100, y: 1640 }, radius: 50, direction: 'south' },
      { id: 'spNW', kind: 'spawn', pos: { x: 400, y: 60 }, radius: 50, direction: 'northWest' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3120, y: 1640 }, radius: 50, direction: 'southEast' },
    ],
    paths: [
      { id: 'road', points: ['cvStart', 'gapA', 'cvW1', 'gapB', 'cvW2', 'gapC', 'home'] },
    ],
  },
  convoy: { unitId: 'cv_hauler', pathId: 'road', speed: 16 },
  objectives: [
    { id: 'escort', type: 'escort', label: '승무원 수송대를 본기지까지 호송' },
    { id: 'shelter', type: 'holdOut', duration: 100, label: '412명이 모두 기지에 들어갈 때까지 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '요람호 임시 거점을 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 300 }, alloy: 280, ether: 90, label: '본기지 마중 보급' },
    { id: 'sup2', trigger: { type: 'time', at: 600 }, alloy: 320, ether: 110, label: '두 번째 마중 보급' },
  ],
  waves: [
    { id: 't01', label: '체온을 맡은 유충 떼', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'cvW1', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_siphon', count: 2, spawnInterval: 1 }] },
    { id: 't02', label: '거점 뒤쪽 습격', trigger: { type: 'time', at: 110 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 6, spawnInterval: 0.3 }] },
    { id: 't03', label: '남쪽 무리', trigger: { type: 'time', at: 230 }, spawnPointId: 'spS', targetPointId: 'cvW1', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 't04', label: '도관 위 매복', trigger: { type: 'time', at: 340 }, spawnPointId: 'spN', targetPointId: 'cvW2', warningLead: 16,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 't05', label: '두 번째 거점 습격', trigger: { type: 'time', at: 430 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }] },
    { id: 't06', label: '땅을 뚫은 손', trigger: { type: 'time', at: 520 }, spawnPointId: 'spS', targetPointId: 'cvW2', warningLead: 18,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 't07', label: '고개 위 추격대', trigger: { type: 'time', at: 640 }, spawnPointId: 'spNW', targetPointId: 'gapC', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 't08', label: '본기지를 노리는 무리', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 12 }, spawnPointId: 'spNW', targetPointId: 'home', warningLead: 14,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 't09', label: '마지막 손', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 50 }, spawnPointId: 'spN', targetPointId: 'home', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '수송대는 호위가 곁에 있어야 움직이고, 적이 가까우면 멈춥니다. 요람호 거점도 비워 두지 마십시오.' },
    { id: 'r2', trigger: { type: 'time', at: 57 }, who: '하나', text: '북쪽에서 유충 떼예요! 사람들 체온을 맡은 거예요. 수송대 옆을 지켜 주세요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'time', at: 152 }, who: '벡스', text: '요람호 거점 뒤로 들어옵니다! 수송대만 보다가 집을 잃으면 안 돼요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'time', at: 522 }, who: '이레', text: '…저 손. 이백 년 전에도 저걸 봤소. 문이 벌써 그만큼 벌어졌단 말이군.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 2 }, who: '하나', text: '본기지 도착! 사람들이 내리고 있어요. 다 들어갈 때까지만 버텨 주세요!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '요람호 승무원 412명이 모두 깨어났습니다. 본기지로 옮겨야 합니다. 그런데 요람이 멈춘 뒤로 빙해 쪽 무리가 다시 움직이고 있습니다.' },
      { who: '하나', text: '하늘문 봉인 수치도 떨어지고 있어요. 5장 때 우리가 건 봉인인데… 무언가 힘이 빠져나가는 것처럼요.' },
      { who: '이레', text: '요람호 선장 이레요. 이백 년 늦게 인사하게 됐군. 내 사람들을 옮겨 주시오. 옮기고 나면, 내가 아는 걸 전부 말하겠소.' },
      { who: '룩', text: '사백 명을 줄 세워 걷게 하는 호송이라… 굶주린 놈들한텐 잔칫상이겠군요.' },
    ],
    outro: [
      { who: '하나', text: '마지막 한 사람까지 기지에 들어왔어요. 412명, 한 명도 빠짐없이요!' },
      { who: '이레', text: '고맙소. 이제 약속대로 말하겠소. 이백 년 전 우리가 이 땅에 반응로를 켰을 때, 북쪽 고리가 처음으로 떨렸소. 그 너머에 무언가 있었지.' },
      { who: '이레', text: '선주가 남긴 기록은 그것을 「아귀」라 불렀소. 모든 것을 삼키는 굶주림. 빙해의 무리는 그것의 새끼요. 지금까지 여러분이 들은 신호는, 그것이 새끼들에게 문을 안에서 열라고 부르는 소리였소.' },
      { who: '이레', text: '나는 반응로의 힘 일부를 땅속 도관으로 봉인에 흘려 보냈소. 그리고 요람에게 반응로를 끄지 말라고만 명령했지. 이유는 말해 주지 않았소. …요람이 멈춘 지금, 봉인을 받치던 그 힘이 끊겼소.' },
      { who: '관제', text: '7장 첫 작전 완료. …옛 도관을 다시 살려야 합니다. 다음 작전을 준비하겠습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bTcFast', type: 'finishWithin', seconds: 960, label: '16분 안에 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bTcBase', type: 'baseHpAbove', ratio: 0.7, label: '요람호 거점 내구도 70% 이상 지키며 승리', reward: { commanderExp: 150, frontierData: 24 } },
    { id: 'bTcKills', type: 'kills', count: 85, label: '적 85기 처치', reward: { commanderExp: 160, frontierData: 27 } },
  ],
  rewards: {
    commanderExp: 1900,
    frontierData: 280,
    firstClearBonus: { commanderExp: 900, frontierData: 160 },
  },
};

export default mission;
