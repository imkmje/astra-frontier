import type { MissionDef, WaveDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.133 외전 「별 줍는 밤」: 정사와 상관없는 놀이 작전.
 * 가운데 기지 둘레로 별똥별이 떨어진다. 붉은 원을 피했다가 식은 조각을 줍는다. 11분 안에 조각을 모으면 승리.
 * - 강습 수송차(thieves)는 싸우지 않고 조각을 싣고 달아난다. 부수면 도로 쏟아진다.
 * - 3분 20초·6분 20초·9분: 「큰별」. 조각이 많은 대신 원이 크고 아프다. 큰별에 맞춰 잔해 군단도 몰려온다.
 */
const SIDES = ['spN', 'spE', 'spS', 'spW'] as const;
/** 조각을 노리는 수송차: 45초 ~ 10분 25초, 40초마다. 갈수록 여러 대 */
const thiefWaves: WaveDef[] = Array.from({ length: 15 }, (_, i) => ({
  id: `t${i + 1}`, label: `조각을 노리는 수송차 ${i + 1}`, trigger: { type: 'time', at: 45 + i * 40 }, spawnPointId: SIDES[(i * 3) % 4],
  targetPointId: 'playerBase', warningLead: 8, quiet: true,
  groups: [{ unitId: 'en_raider', count: 3 + Math.floor(i / 4), spawnInterval: 0.8 }],
}));
/** 기지를 노리는 부대: [시각, 방향, 보병, 파쇄 전차, 포격차] */
const RAIDS: Array<[number, number, number, number, number]> = [
  [95, 1, 6, 0, 0], [150, 3, 6, 1, 0], [215, 0, 8, 1, 0], [280, 2, 8, 1, 1], [340, 1, 8, 2, 0],
  [395, 3, 10, 2, 1], [455, 0, 10, 2, 1], [510, 2, 10, 3, 1], [560, 1, 12, 3, 2],
];
const raidWaves: WaveDef[] = RAIDS.map(([at, side, inf, crush, art], i) => ({
  id: `r${i + 1}`, label: `잔해 군단 ${i + 1}차 습격`, trigger: { type: 'time', at }, spawnPointId: SIDES[side],
  targetPointId: 'playerBase', warningLead: 12,
  groups: [
    { unitId: 'en_infantry', count: inf, spawnInterval: 0.6 },
    ...(crush ? [{ unitId: 'en_crusher', count: crush, spawnInterval: 1.5 }] : []),
    ...(art ? [{ unitId: 'en_artillery', count: art, spawnInterval: 1.2 }] : []),
  ],
}));

const mission: MissionDef = {
  id: 'starGather',
  name: '외전: 별 줍는 밤',
  briefing:
    '오늘은 기록에 남지 않는 작전이다. 일 년에 하루, 이 협곡에는 밤새 별똥별이 쏟아진다. 11분 안에 조각 5600을 모으면 된다.',
  notes: [
    '붉은 원이 뜬 자리는 비켰다가, 별이 식으면 조각을 주워라.',
    '조각은 40초 뒤 사라지고, 가까이 간 병력 쪽으로 끌려온다.',
    '잔해 군단의 수송차도 조각을 노린다. 싣고 달아나는 차는 부숴서 되찾아라.',
  ],
  chapter: SIDE_CHAPTER,
  order: 31,
  recommendedLevel: 8,
  startResources: { alloy: 280, ether: 90 },
  baseAlloyPerSecond: 5,
  timeLimit: 660,
  haulName: '별 조각',
  starfall: { start: 14, interval: 17, count: 3, radius: 85, damage: 110, warn: 3.2, amount: 60,
    big: { at: [200, 380, 540], radius: 170, damage: 260, amount: 420 } },
  thieves: ['en_raider'],
  map: {
    width: 2500,
    height: 1500,
    terrain: {
      contourSeed: 5133,
      biome: 'shadow',
      blockers: [
        [{ x: 640, y: 300 }, { x: 800, y: 270 }, { x: 850, y: 390 }, { x: 690, y: 430 }],
        [{ x: 1690, y: 1060 }, { x: 1850, y: 1040 }, { x: 1880, y: 1170 }, { x: 1720, y: 1200 }],
        [{ x: 1760, y: 330 }, { x: 1880, y: 310 }, { x: 1900, y: 430 }, { x: 1780, y: 450 }],
        [{ x: 560, y: 1050 }, { x: 690, y: 1070 }, { x: 680, y: 1190 }, { x: 550, y: 1180 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 1250, y: 750 }, radius: 92, label: '아군 기지', hp: 4400, turret: { damage: 28, cooldown: 0.85, range: 250 } },
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 930, y: 640 }, radius: 60, label: '자재 광맥', captureTime: 6, alloyPerSecond: 2.3 },
      { id: 'ether1', kind: 'etherNode', pos: { x: 1570, y: 860 }, radius: 60, label: '에테르 샘', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'spN', kind: 'spawn', pos: { x: 1250, y: 40 }, radius: 50, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 2460, y: 720 }, radius: 50, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 1250, y: 1460 }, radius: 50, direction: 'south' },
      { id: 'spW', kind: 'spawn', pos: { x: 40, y: 780 }, radius: 50, direction: 'west' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'haul', type: 'haul', amount: 5600, label: '별 조각 5600 모으기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' },
  ],
  waves: [...thiefWaves, ...raidWaves],
  radioScript: [
    { id: 'n1', trigger: { type: 'time', at: 5 }, who: '하나', text: '하늘 좀 보세요! 벌써 하나 떨어졌어요. 소원 비셨어요?' },
    { id: 'n2', trigger: { type: 'time', at: 72 }, who: '벡스', text: '식은 조각은 아직 따뜻합니다. 주머니에는 넣지 마세요. 제가 넣어 봤습니다.' },
    { id: 'n3', trigger: { type: 'time', at: 190 }, who: '관제', text: '큰별이 떨어집니다. 원이 넓습니다. 충분히 물러났다가 조각을 챙기십시오.', tone: 'warn' },
    { id: 'n4', trigger: { type: 'time', at: 300 }, who: '룩', text: '별은 적도 가리지 않습니다. 저쪽이 원 안에 서 있거든, 굳이 말리지 맙시다.' },
    { id: 'n5', trigger: { type: 'time', at: 370 }, who: '관제', text: '두 번째 큰별입니다. 수송차들도 그쪽으로 방향을 틀었습니다.', tone: 'warn' },
    { id: 'n6', trigger: { type: 'time', at: 470 }, who: '하나', text: '조각을 귀에 대 보면 작은 소리가 나요. 바람 소리 같기도 하고, 누가 웃는 소리 같기도 해요.' },
    { id: 'n7', trigger: { type: 'time', at: 530 }, who: '관제', text: '오늘 밤 마지막 큰별입니다.', tone: 'warn' },
    { id: 'n8', trigger: { type: 'time', at: 600 }, who: '하나', text: '1분 남았어요! 곧 날이 밝아요. 떨어진 것부터 주워요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '오늘 밤이에요! 일 년에 딱 하루, 별이 비처럼 내리는 날이요.' },
      { who: '벡스', text: '조각 하나면 등불을 한 달은 켭니다. 모아서 정착지마다 하나씩 나눠 주기로 했어요.' },
      { who: '룩', text: '낭만적인 밤이군요. 맞으면 아프다는 점만 빼면 말입니다.' },
      { who: '관제', text: '붉은 원이 보이면 비키고, 식으면 줍습니다. 잔해 군단이 가져가기 전에 서두르십시오.' },
    ],
    outro: [
      { who: '하나', text: '다 모았어요! 정착지마다 돌리고도 하나가 남아요.' },
      { who: '벡스', text: '남는 건 관제실에 두죠. 밤새 불이 켜진 곳이니까요.' },
      { who: '관제', text: '규정에는 없는 물건입니다. …창가에 두십시오.' },
    ],
  },
  bonusObjectives: [
    { id: 'bStarFast', type: 'finishWithin', seconds: 540, label: '9분 안에 승리', reward: { commanderExp: 140, frontierData: 24 } },
    { id: 'bStarBase', type: 'baseHpAbove', ratio: 0.7, label: '기지 내구도 70% 이상 지키며 승리', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bStarKills', type: 'kills', count: 80, label: '적 80기 처치', reward: { commanderExp: 120, frontierData: 20 } },
  ],
  rewards: { commanderExp: 800, frontierData: 120, firstClearBonus: { commanderExp: 400, frontierData: 75 } },
};

export default mission;
