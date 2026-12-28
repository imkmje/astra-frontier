import type { MissionDef, WaveDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.4 외전 「열차 강도」: 정사와 상관없는 놀이 작전.
 * 잔해 군단 화물 열차가 둥근 선로를 계속 돈다(잡지 않으면 몇 바퀴든). 화물칸을 부수면 보급 상자가 떨어지고,
 * 내 병력이 그 자리를 지나가야 주워진다. 12분 안에 보급품 4800을 챙기면 승리.
 * 편성이 올 때마다 열차가 조금씩 빨라지고 호위가 늘어난다. 경비대 습격도 점점 세진다.
 * - 5분 30초: 금고 열차 「황금 급행」(상자 400어치)
 * - 9분: 금고 열차 「백금 급행」(상자 400어치, 호위 셋)
 * - 10분 30초: 장갑 열차 「강철 성채」(상자 600어치) — 포탑 객차를 앞뒤로 달고 되쏜다
 */
const LOOP = ['rail0', 'rail1', 'rail2', 'rail3', 'rail4', 'rail5', 'rail6', 'rail7', 'rail0'];

/** 화물 편성: [시각, 호위, 화물칸, 선로 속도] */
const TRAINS: Array<[number, number, number, number]> = [
  [12, 1, 3, 34], [58, 1, 3, 36], [104, 1, 4, 38], [150, 2, 4, 41],
  [198, 2, 5, 44], [246, 2, 5, 47], [294, 2, 6, 50], [372, 2, 6, 54],
  // 금고 열차 뒤로도 편성은 계속 온다. 빨라지는 폭은 조금씩 줄인다 (60을 넘지 않게)
  [420, 2, 6, 56], [470, 3, 6, 57], [516, 3, 7, 58], [580, 3, 7, 59], [690, 2, 5, 60],
];
const trainWaves: WaveDef[] = TRAINS.map(([at, esc, cargo, speed], i) => ({
  id: `t${i + 1}`, label: `화물 열차 ${i + 1}호`, trigger: { type: 'time', at }, spawnPointId: 'rail0', pathId: 'loop',
  pathSpeed: speed, onPathEnd: 'restart', warningLead: 8,
  groups: [{ unitId: 'en_escortCar', count: esc, spawnInterval: 1.6 }, { unitId: 'en_cargoCar', count: cargo, spawnInterval: 1.35 }],
}));

const mission: MissionDef = {
  id: 'trainHeist',
  name: '외전: 열차 강도',
  briefing:
    '오늘은 기록에 남지 않는 작전이다. 잔해 군단의 화물 열차가 보급품을 가득 싣고 둥근 선로를 빙빙 돈다. 화물칸을 부수고 떨어진 상자를 병력으로 주워 12분 안에 보급품 4800을 챙겨라.',
  notes: [
    '상자는 40초 뒤 사라지고, 가까이 간 병력에게 끌려온다.',
    '주운 양의 절반은 바로 자재가 된다.',
    '금고 열차가 두 번 들어오고, 끝 무렵에는 되쏘는 장갑 열차가 온다.',
  ],
  chapter: SIDE_CHAPTER,
  order: 28,
  recommendedLevel: 8,
  startResources: { alloy: 260, ether: 80 },
  baseAlloyPerSecond: 5,
  timeLimit: 720,
  loot: { en_cargoCar: 60, en_escortCar: 20, en_bossTrain: 400, en_turretCar: 40, en_armoredTrain: 600 },
  map: {
    width: 2600,
    height: 1500,
    terrain: {
      contourSeed: 5401,
      biome: 'steppe',
      blockers: [
        // 선로 안쪽 바위 언덕 (가운데로 질러가지 못하게)
        [{ x: 1350, y: 620 }, { x: 1620, y: 600 }, { x: 1700, y: 820 }, { x: 1480, y: 900 }, { x: 1320, y: 800 }],
        [{ x: 520, y: 180 }, { x: 680, y: 200 }, { x: 660, y: 330 }, { x: 500, y: 300 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 250, y: 760 }, radius: 90, label: '아군 기지', hp: 3800, turret: { damage: 24, cooldown: 0.9, range: 240 } },
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 420, y: 420 }, radius: 60, label: '자재 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'ether1', kind: 'etherNode', pos: { x: 430, y: 1120 }, radius: 60, label: '에테르 노드', captureTime: 6, etherPerSecond: 1.2 },
      { id: 'yard', kind: 'alloyNode', pos: { x: 1250, y: 1000 }, radius: 60, label: '화물 집하장', captureTime: 8, alloyPerSecond: 2.5 },
      // 둥근 선로 (rail0 에서 출발해 rail0 으로 돌아온다)
      { id: 'rail0', kind: 'spawn', pos: { x: 1000, y: 300 }, radius: 50, label: '화물 선로', direction: 'north' },
      { id: 'rail1', kind: 'waypoint', pos: { x: 1700, y: 230 }, radius: 40 },
      { id: 'rail2', kind: 'waypoint', pos: { x: 2200, y: 430 }, radius: 40 },
      { id: 'rail3', kind: 'waypoint', pos: { x: 2340, y: 800 }, radius: 40 },
      { id: 'rail4', kind: 'waypoint', pos: { x: 2120, y: 1180 }, radius: 40 },
      { id: 'rail5', kind: 'waypoint', pos: { x: 1550, y: 1300 }, radius: 40 },
      { id: 'rail6', kind: 'waypoint', pos: { x: 950, y: 1220 }, radius: 40 },
      { id: 'rail7', kind: 'waypoint', pos: { x: 760, y: 760 }, radius: 40 },
      // 훼방꾼 출현점
      { id: 'spN', kind: 'spawn', pos: { x: 1400, y: 40 }, radius: 50, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 2560, y: 760 }, radius: 50, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 1800, y: 1460 }, radius: 50, direction: 'south' },
    ],
    paths: [{ id: 'loop', points: LOOP }],
  },
  objectives: [
    { id: 'haul', type: 'haul', amount: 4800, label: '보급품 4800 챙기기 (12분 안에)' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' },
  ],
  waves: [
    ...trainWaves,
    // 금고 열차: 느리고 단단하다. 호위 객차가 바로 뒤를 따른다
    { id: 'vault', label: '금고 열차 「황금 급행」', trigger: { type: 'time', at: 330 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 30, onPathEnd: 'restart', warningLead: 15,
      groups: [{ unitId: 'en_bossTrain', count: 1 }] },
    { id: 'vaultEscort', label: '금고 호위 객차', trigger: { type: 'time', at: 333.5 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 30, onPathEnd: 'restart', warningLead: 15, quiet: true,
      groups: [{ unitId: 'en_escortCar', count: 2, spawnInterval: 1.8 }] },
    // 두 번째 금고 열차: 조금 빠르고 호위가 셋
    { id: 'vault2', label: '금고 열차 「백금 급행」', trigger: { type: 'time', at: 540 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 34, onPathEnd: 'restart', warningLead: 15,
      groups: [{ unitId: 'en_bossTrain', count: 1 }] },
    { id: 'vault2Escort', label: '금고 호위 객차', trigger: { type: 'time', at: 543.5 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 34, onPathEnd: 'restart', warningLead: 15, quiet: true,
      groups: [{ unitId: 'en_escortCar', count: 3, spawnInterval: 1.8 }] },
    // 장갑 열차: 포탑 객차가 앞장서고, 성채가 가운데, 호위 차량이 뒤를 막는다
    { id: 'armoredLead', label: '포탑 객차', trigger: { type: 'time', at: 620 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 32, onPathEnd: 'restart', warningLead: 20, quiet: true,
      groups: [{ unitId: 'en_turretCar', count: 2, spawnInterval: 1.6 }] },
    { id: 'armored', label: '장갑 열차 「강철 성채」', trigger: { type: 'time', at: 624 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 32, onPathEnd: 'restart', warningLead: 20,
      groups: [{ unitId: 'en_armoredTrain', count: 1 }] },
    { id: 'armoredTail', label: '장갑 열차 꼬리', trigger: { type: 'time', at: 628 }, spawnPointId: 'rail0', pathId: 'loop', pathSpeed: 32, onPathEnd: 'restart', warningLead: 20, quiet: true,
      groups: [{ unitId: 'en_turretCar', count: 1 }, { unitId: 'en_escortCar', count: 2, spawnInterval: 1.6 }] },
    // 훼방꾼: 기지를 노린다
    { id: 'a1', label: '경비 드론', trigger: { type: 'time', at: 85 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 12,
      groups: [{ unitId: 'en_swarmDrone', count: 6, spawnInterval: 0.6 }] },
    { id: 'a2', label: '철도 경비대', trigger: { type: 'time', at: 175 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_infantry', count: 6, spawnInterval: 0.9 }, { unitId: 'en_raider', count: 2, spawnInterval: 1.2 }] },
    { id: 'a3', label: '철도 경비대 증원', trigger: { type: 'time', at: 265 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.9 }] },
    { id: 'a4', label: '화난 역장의 기동대', trigger: { type: 'time', at: 395 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_raider', count: 4, spawnInterval: 1 }, { unitId: 'en_swarmDrone', count: 8, spawnInterval: 0.5 }] },
    { id: 'a5', label: '철도 경비대 중장갑 분대', trigger: { type: 'time', at: 470 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 2 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.9 }, { unitId: 'en_artillery', count: 1 }] },
    { id: 'a6', label: '역장의 비상 소집', trigger: { type: 'time', at: 565 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_raider', count: 5, spawnInterval: 1 }, { unitId: 'en_swarmDrone', count: 10, spawnInterval: 0.5 }, { unitId: 'en_infantry', count: 4, spawnInterval: 0.9 }] },
    { id: 'a7', label: '철도 공안 총출동', trigger: { type: 'time', at: 655 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 2 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.5 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.8 }, { unitId: 'en_raider', count: 2, spawnInterval: 1.2 }] },
  ],
  radioScript: [
    { id: 'h1', trigger: { type: 'time', at: 14 }, who: '하나', text: '첫 열차 들어와요! 화물칸을 노리세요. 호위 차량은… 덤이에요.' },
    { id: 'h2', trigger: { type: 'time', at: 70 }, who: '룩', text: '상자는 오래 안 기다립니다. 쏘는 부대 따로, 줍는 부대 따로 두면 편하죠.' },
    { id: 'h3', trigger: { type: 'time', at: 210 }, who: '하나', text: '열차가 점점 빨라져요! 누가 기관사한테 커피 줬어요?', tone: 'warn' },
    { id: 'h4', trigger: { type: 'time', at: 318 }, who: '관제', text: '금고 열차 접근. 저건 한 번에 크게 털 만합니다. 상자 400어치.', tone: 'warn' },
    { id: 'h5', trigger: { type: 'time', at: 405 }, who: '룩', text: '금고를 털고 나니 다들 표정이 밝군요. 문제는 역장 표정이 전혀 밝지 않다는 겁니다.' },
    { id: 'h6', trigger: { type: 'time', at: 462 }, who: '하나', text: '역장 아저씨가 이번엔 큰 걸 끌고 왔어요! 기지 쪽도 좀 봐 주세요!', tone: 'warn' },
    { id: 'h7', trigger: { type: 'time', at: 528 }, who: '관제', text: '두 번째 금고 열차 「백금 급행」 접근. 이번엔 호위가 셋입니다. 그래도 상자 400어치입니다.', tone: 'warn' },
    { id: 'h8', trigger: { type: 'time', at: 588 }, who: '하나', text: '선로가 덜덜 떨려요. 저거… 화물 열차 소리 아니죠?' },
    { id: 'h9', trigger: { type: 'time', at: 602 }, who: '관제', text: '장갑 열차 「강철 성채」 접근. 되쏘는 열차입니다. 털면 상자 600어치.', tone: 'warn' },
    { id: 'h10', trigger: { type: 'time', at: 632 }, who: '룩', text: '저건 열차가 아니라 바퀴 달린 요새입니다. 포탑 객차부터 떼어 내십시오.' },
    { id: 'h11', trigger: { type: 'time', at: 660 }, who: '하나', text: '1분 남았어요! 주머니에 들어가는 건 다 넣어요!', tone: 'warn' },
    { id: 'h12', trigger: { type: 'time', at: 692 }, who: '관제', text: '막차입니다. 이 열차를 놓치면 다음 차는 없습니다.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '지금부터는 공식 작전이 아닙니다. 기록에도 남지 않습니다. …아마도요.' },
      { who: '하나', text: '잔해 군단 화물 열차가 둥근 선로를 빙빙 돌고 있대요. 보급품을 잔뜩 싣고요!' },
      { who: '룩', text: '그러니까 우리가 지금 열차를 털러 간다는 겁니까?' },
      { who: '하나', text: '이거 진짜 해도 되는 거예요?' },
      { who: '관제', text: '외전이라 괜찮습니다. 12분 안에 4800. 상자는 병력이 직접 밟아야 주워집니다.' },
      { who: '관제', text: '참고로 오늘 선로에는 금고 열차가 두 번 들어옵니다. 마지막엔… 조금 큰 게 옵니다.' },
    ],
    outro: [
      { who: '하나', text: '다 챙겼어요! 근데 이거… 장부에 뭐라고 적어요?' },
      { who: '관제', text: '적지 마십시오. 외전입니다.' },
      { who: '룩', text: '다음 작전에 보급이 유난히 넉넉하면, 다들 모른 척합시다.' },
    ],
  },
  bonusObjectives: [
    // 예전 「보급품 2200」은 1500에서 이미 승리로 끝나 이룰 수 없었다 → 금고·성채를 터는 처치 목표로 바꿈
    { id: 'bHeistWreck', type: 'kills', count: 100, label: '열차·경비 100대 부수기', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bHeistFast', type: 'finishWithin', seconds: 660, label: '11분 안에 승리', reward: { commanderExp: 140, frontierData: 24 } },
    { id: 'bHeistBase', type: 'baseHpAbove', ratio: 0.8, label: '기지 내구도 80% 아래로 떨어뜨리지 않기', reward: { commanderExp: 100, frontierData: 16 } },
  ],
  rewards: {
    commanderExp: 840,
    frontierData: 130,
    firstClearBonus: { commanderExp: 400, frontierData: 80 },
  },
};

export default mission;
