import type { MissionDef } from '../../engine/types';

/**
 * 8장 첫 작전 (5.0, 페이즈 2 「귀환선」): 환영 행렬. 결말 몇 해 뒤, 본국 개척 연합 본대 함대가 내려온다.
 * 본대 선발대의 장비 수송차를 잠깬터(본기지)에서 북쪽 하늘문 고리 앞까지 안내한다. 길에는 아직 꺼지지 않은 잔해 군단이 남아 있다.
 * 적은 옛 적뿐이고 연합은 친절하다. 복선: 하나가 연합 함대 통신에서 「좌표 7」이라는 말을 자꾸 듣는다.
 */
const mission: MissionDef = {
  id: 'welcomeParade',
  name: '환영 행렬',
  chapter: 8,
  enemyBoost: { hp: 0.9, damage: 0.6 },
  briefing:
    '몇 해 만에 하늘에 배가 떴다. 본국 개척 연합 본대다. 연합 선발대의 장비 수송차를 잠깬터에서 북쪽 하늘문 고리 앞까지 안내하라. 길에는 아직 꺼지지 않은 잔해 군단이 남아 있다. 수송차는 곁에 내 병력이 있어야 움직이고, 적이 가까우면 멈춘다. 길목을 치우며 함께 가라.',
  order: 25,
  recommendedLevel: 12,
  startResources: { alloy: 420, ether: 150 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 8080,
      biome: 'ash',
      blockers: [
        [{ x: 820, y: 220 }, { x: 1000, y: 200 }, { x: 1020, y: 520 }, { x: 840, y: 540 }],
        [{ x: 1700, y: 1220 }, { x: 1880, y: 1200 }, { x: 1900, y: 1560 }, { x: 1720, y: 1580 }],
        [{ x: 2350, y: 260 }, { x: 2520, y: 240 }, { x: 2540, y: 560 }, { x: 2370, y: 580 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 900 }, radius: 100, label: '잠깬터', hp: 6000, turret: { damage: 36, cooldown: 0.8, range: 260 } },
      { id: 'cvStart', kind: 'waypoint', pos: { x: 480, y: 900 }, radius: 40, label: '잠깬터 북문' },
      { id: 'gapA', kind: 'relay', post: 'outpost', pos: { x: 950, y: 1000 }, radius: 70, label: '무너진 옛 정거장', captureTime: 8,
        garrison: [{ unitId: 'en_infantry', count: 8 }, { unitId: 'en_raider', count: 2 }] },
      { id: 'cvW1', kind: 'waypoint', pos: { x: 1350, y: 860 }, radius: 40 },
      { id: 'gapB', kind: 'relay', post: 'outpost', pos: { x: 1750, y: 760 }, radius: 70, label: '재 덮인 고갯길', captureTime: 10,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_artillery', count: 2 }, { unitId: 'en_infantry', count: 6 }] },
      { id: 'cvW2', kind: 'waypoint', pos: { x: 2200, y: 900 }, radius: 40 },
      { id: 'gapC', kind: 'relay', post: 'outpost', pos: { x: 2550, y: 1050 }, radius: 70, label: '고리 아래 옛 포대', captureTime: 10,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_lancer', count: 3 }, { unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 6 }] },
      { id: 'site', kind: 'waypoint', pos: { x: 2950, y: 900 }, radius: 90, label: '조사 기지 터' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 400 }, radius: 60, label: '마을 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1400 }, radius: 60, label: '잠깬터 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1500, y: 1450 }, radius: 60, label: '정거장 밑 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 2000, y: 350 }, radius: 60, label: '고원 에테르', captureTime: 10, etherPerSecond: 1.8 },
      { id: 'spN', kind: 'spawn', pos: { x: 1500, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 2300, y: 1740 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 500, y: 1740 }, radius: 50, direction: 'southWest' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3100, y: 80 }, radius: 50, direction: 'northEast' },
    ],
    paths: [
      { id: 'road', points: ['cvStart', 'gapA', 'cvW1', 'gapB', 'cvW2', 'gapC', 'site'] },
    ],
  },
  convoy: { unitId: 'cv_hauler', pathId: 'road', speed: 11 },
  objectives: [
    { id: 'escort', type: 'escort', label: '연합 수송차를 조사 기지 터까지 안내' },
    { id: 'unload', type: 'holdOut', duration: 150, label: '장비를 내리는 동안 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 260 }, alloy: 300, ether: 100, label: '연합 선발대 답례 보급' },
    { id: 'sup2', trigger: { type: 'time', at: 560 }, alloy: 340, ether: 120, label: '연합 함대 보급 낙하' },
  ],
  waves: [
    { id: 'w01', label: '깨어난 옛 자동 병기', trigger: { type: 'time', at: 55 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_infantry', count: 8, spawnInterval: 0.5 }, { unitId: 'en_raider', count: 2, spawnInterval: 1 }] },
    { id: 'w02', label: '행렬을 노리는 잔해', trigger: { type: 'time', at: 100 }, spawnPointId: 'spN', targetPointId: 'cvW1', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.5 }] },
    { id: 'w03', label: '남쪽 포대', trigger: { type: 'time', at: 190 }, spawnPointId: 'spS', targetPointId: 'cvW2', warningLead: 18,
      groups: [{ unitId: 'en_artillery', count: 3, spawnInterval: 1.2 }, { unitId: 'en_bulwark', count: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.5 }] },
    { id: 'w04', label: '빈 마을을 노리는 무리', trigger: { type: 'time', at: 280 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_raider', count: 4, spawnInterval: 0.8 }] },
    { id: 'w05', label: '고리 앞의 마지막 잔해', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 10 }, spawnPointId: 'spNE', targetPointId: 'site', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'en_crusher', count: 3, spawnInterval: 1.5 }, { unitId: 'en_lancer', count: 3, spawnInterval: 1 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.5 }] },
    { id: 'w06', label: '하늘문에 끌린 군체', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 55 }, spawnPointId: 'spS', targetPointId: 'site', warningLead: 16,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.3 }] },
    { id: 'w07', label: '고리 그늘의 옛 포대', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 105 }, spawnPointId: 'spNE', targetPointId: 'site', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_bulwark', count: 1 }, { unitId: 'en_artillery', count: 3, spawnInterval: 1.2 }, { unitId: 'en_mender', count: 2, spawnInterval: 1 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.5 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '오텔', text: '연합 본대 감찰관 오텔입니다. 안내를 맡아 주셔서 고맙습니다. 수송차는 비무장에 가깝습니다. 길을 열어 주십시오.' },
    { id: 'r2', trigger: { type: 'time', at: 120 }, who: '하나', text: '함대 통신이 계속 들려요. 「좌표 7, 접근 중」… 좌표 7이 뭘까요? 우리 지도엔 그런 번호가 없는데.' },
    { id: 'r3', trigger: { type: 'time', at: 300 }, who: '룩', text: '본국 사람들은 몇 해 늦게 온 손님치고는 짐이 참 많군요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 2 }, who: '오텔', text: '도착했습니다. 장비를 내리는 동안만 지켜 주십시오. 하늘문 고리 조사 기지는 여기에 세웁니다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'escort', delay: 57 }, who: '셀린', text: '군체가 문 쪽으로 와요. 화난 게 아니에요. 문 근처가… 다시 아픈 거예요.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '하늘에 배가 떴어요! 하나, 둘… 열 척이 넘어요. 본국 깃발이에요!' },
      { who: '관제', text: '개척 연합 본대 함대 확인. 몇 해 만의 정식 교신입니다. 본대가 선발대를 내립니다.' },
      { who: '오텔', text: '제7개척 방위대에 경의를 표합니다. 하늘문을 닫은 공은 본국에도 전해졌습니다. 이제 고리를 조사하러 왔습니다.' },
      { who: '룩', text: '닫힌 문을 굳이 들여다보러 오셨다니. 반가운 말인지 아닌지 아직은 모르겠군요.' },
      { who: '관제', text: '선발대 수송차를 북쪽 고리 앞까지 안내합니다. 길에 잔해 군단 잔당이 남아 있습니다.' },
    ],
    outro: [
      { who: '오텔', text: '장비 하역 완료. 방위대의 안내에 감사합니다. 조사 기지는 오늘 밤부터 세웁니다.' },
      { who: '하나', text: '또 들렸어요. 「좌표 7 확보, 본대에 보고」. …확보요?' },
      { who: '관제', text: '8장 첫 작전 완료. 연합 조사 기지 공사가 시작됩니다. 모르간 공병대가 지원을 요청받았습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bWpFast', type: 'finishWithin', seconds: 960, label: '16분 안에 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bWpBase', type: 'baseHpAbove', ratio: 0.7, label: '잠깬터 내구도 70% 아래로 떨어뜨리지 않기', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bWpKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 170, frontierData: 28 } },
  ],
  rewards: {
    commanderExp: 2100,
    frontierData: 320,
    firstClearBonus: { commanderExp: 1000, frontierData: 180 },
  },
};

export default mission;
