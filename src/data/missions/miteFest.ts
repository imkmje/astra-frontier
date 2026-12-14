import type { MissionDef, WaveDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.4 외전 「진드기 대축제」: 정사와 상관없는 놀이 작전.
 * 5분 동안 진드기가 사방에서 쏟아진다. 진드기는 아주 약하지만 끝없이 많다.
 * - 궁극기 게이지가 3배로 차서 몇 번이고 쓸 수 있다.
 * - 연속 처치(2.5초 안에 다음 처치)를 센다. 최고 기록이 보너스 목표.
 * - 한 번에 살아 있는 적은 80마리까지 (기기가 버티게). 꽉 차면 다음 진드기는 자리가 날 때까지 기다린다.
 * 4분째 「큰엄마 진드기」(여왕 군체)가 나타난다.
 */
const SPAWNS = ['spN', 'spE', 'spS', 'spNE'] as const;
const miteWaves: WaveDef[] = Array.from({ length: 15 }, (_, i) => ({
  id: `m${i + 1}`, label: `진드기 떼 ${i + 1}`, trigger: { type: 'time', at: 4 + i * 20 }, spawnPointId: SPAWNS[i % SPAWNS.length],
  targetPointId: 'playerBase', warningLead: 4, quiet: true,
  groups: [
    { unitId: 'en_mite', count: 24 + i * 5, spawnInterval: 0.14 },
    // 중반부터 산성 포자충이 섞여 뭉친 병력을 노린다
    ...(i >= 5 ? [{ unitId: 'en_spitter', count: Math.floor(i / 3), spawnInterval: 0.6 }] : []),
  ],
}));
// 사이사이 다른 방향에서 작은 떼가 하나 더
const sideWaves: WaveDef[] = Array.from({ length: 7 }, (_, i) => ({
  id: `s${i + 1}`, label: `진드기 곁가지 ${i + 1}`, trigger: { type: 'time', at: 34 + i * 40 }, spawnPointId: SPAWNS[(i + 2) % SPAWNS.length],
  targetPointId: 'playerBase', warningLead: 4, quiet: true,
  groups: [{ unitId: 'en_mite', count: 14 + i * 3, spawnInterval: 0.18 }],
}));

const mission: MissionDef = {
  id: 'miteFest',
  name: '외전: 진드기 대축제',
  briefing:
    '오늘은 기록에 남지 않는 작전이다. 결정 군체가 한 해에 한 번 여는 「진드기 대축제」가 하필 우리 기지 앞에서 열렸다. 5분 동안 기지를 지켜라. 궁극기(12레벨부터)가 세 배로 빨리 찬다. 마음껏 쓰고, 연속 처치 기록을 세워 보자.',
  chapter: SIDE_CHAPTER,
  order: 29,
  recommendedLevel: 12, // 궁극기가 열리는 레벨
  startResources: { alloy: 300, ether: 100 },
  baseAlloyPerSecond: 6,
  enemyCap: 80,
  ultChargeMul: 3,
  combo: { window: 2.5 },
  map: {
    width: 2200,
    height: 1400,
    terrain: {
      contourSeed: 5402,
      biome: 'crystal',
      blockers: [
        [{ x: 700, y: 330 }, { x: 860, y: 300 }, { x: 900, y: 420 }, { x: 740, y: 460 }],
        [{ x: 1350, y: 960 }, { x: 1520, y: 940 }, { x: 1540, y: 1080 }, { x: 1380, y: 1100 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 1100, y: 700 }, radius: 95, label: '아군 기지', hp: 4500, turret: { damage: 26, cooldown: 0.8, range: 250 } },
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 760, y: 900 }, radius: 60, label: '자재 광맥', captureTime: 5, alloyPerSecond: 2.5 },
      { id: 'ether1', kind: 'etherNode', pos: { x: 1440, y: 500 }, radius: 60, label: '에테르 노드', captureTime: 5, etherPerSecond: 1.5 },
      { id: 'spN', kind: 'spawn', pos: { x: 1000, y: 40 }, radius: 60, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 2160, y: 760 }, radius: 60, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 1200, y: 1360 }, radius: 60, direction: 'south' },
      { id: 'spNE', kind: 'spawn', pos: { x: 40, y: 640 }, radius: 60, direction: 'west' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'survive', type: 'holdOut', duration: 300, label: '진드기 대축제에서 5분 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' },
  ],
  waves: [
    ...miteWaves,
    ...sideWaves,
    { id: 'bigMama', label: '큰엄마 진드기', trigger: { type: 'time', at: 235 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_hiveMother', count: 1 }] },
  ],
  radioScript: [
    { id: 'f1', trigger: { type: 'time', at: 8 }, who: '하나', text: '와… 땅이 움직여요. 아, 땅이 아니라 진드기네요.' },
    { id: 'f2', trigger: { type: 'time', at: 45 }, who: '셀린', text: '이 아이들은 화난 게 아니에요. 그냥… 신난 거예요. 축제니까.' },
    { id: 'f3', trigger: { type: 'time', at: 120 }, who: '룩', text: '궁극기가 벌써 또 찼습니다. 아끼지 마십시오. 오늘은 그런 날입니다.' },
    { id: 'f4', trigger: { type: 'time', at: 222 }, who: '관제', text: '대형 신호. 축제 주최자가 직접 나오는 것 같습니다.', tone: 'warn' },
    { id: 'f5', trigger: { type: 'time', at: 270 }, who: '하나', text: '30초만 더요! 누가 진드기 몇 마리 잡았는지 세고 있어요?', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '지금부터는 공식 작전이 아닙니다. 기록에도 남지 않습니다.' },
      { who: '하나', text: '결정 군체가 일 년에 한 번 「진드기 대축제」를 연대요. 올해 장소가… 우리 기지 앞마당이에요.' },
      { who: '셀린', text: '초대장은 못 받았는데, 이미 와 버렸네요.' },
      { who: '관제', text: '5분만 버티면 축제는 끝납니다. 이번엔 궁극기가 세 배로 빨리 찹니다. 마음껏 쓰십시오.' },
    ],
    outro: [
      { who: '하나', text: '끝났어요! 근데 기지 앞이 온통 보라색이에요…' },
      { who: '셀린', text: '내년에도 여기서 한대요. 장소가 마음에 들었나 봐요.' },
      { who: '관제', text: '내년 일은 내년에. 청소 당번은 지금 정하겠습니다.' },
    ],
  },
  bonusObjectives: [
    // 처치 목표는 나오는 적의 65% 이하 (작전 규칙)
    { id: 'bFest250', type: 'kills', count: 250, label: '진드기 250마리', reward: { commanderExp: 80, frontierData: 14 } },
    { id: 'bFest450', type: 'kills', count: 450, label: '진드기 450마리', reward: { commanderExp: 130, frontierData: 22 } },
    { id: 'bFest650', type: 'kills', count: 650, label: '진드기 650마리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bFestCombo', type: 'combo', count: 250, label: '연속 처치 250', reward: { commanderExp: 150, frontierData: 26 } },
  ],
  rewards: {
    commanderExp: 650,
    frontierData: 100,
    firstClearBonus: { commanderExp: 380, frontierData: 70 },
  },
};

export default mission;
