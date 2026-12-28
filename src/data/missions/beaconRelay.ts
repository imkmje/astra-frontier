import type { MissionDef, WaveDef, WaveGroupDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.176 외전 「봉화 이어달리기」: 정사와 상관없는 놀이 작전. 새해 첫날 새벽.
 * 떡국 재료를 실은 수송선이 짙은 어둠 속에서 길을 잃었다. 봉화 열두 자리 가운데 열 곳을 차례대로 켜서 배를 데려온다.
 * 남은 시간은 65초에서 시작해 봉화를 켤 때마다 늘어난다 (규칙은 engine/torch.ts). 켤 때마다 날이 조금씩 밝는다.
 */
const team = (...g: Array<[string, number]>): WaveGroupDef[] => g.map(([unitId, count]) => ({ unitId, count, spawnInterval: 0 }));
const RAIDS = [['spNW', 70], ['spSW', 150], ['spNW', 230], ['spSW', 310], ['spNW', 390], ['spSW', 470]] as const;
const waves: WaveDef[] = RAIDS.map(([spawnPointId, at], i) => ({
  id: `b${i + 1}`, label: '좀도둑 떼', trigger: { type: 'time', at }, spawnPointId, targetPointId: 'playerBase', warningLead: 8,
  groups: [{ unitId: 'en_infantry', count: 4 + i, spawnInterval: 0.4 }, { unitId: 'en_swarmDrone', count: 4 + i * 2, spawnInterval: 0.25 }],
}));
const fire = (id: string, x: number, y: number, label: string) => ({ id, kind: 'relic' as const, relic: 'hearth' as const, pos: { x, y }, radius: 85, label, captureTime: 8 });

const mission: MissionDef = {
  id: 'beaconRelay',
  name: '외전: 봉화 이어달리기',
  briefing:
    '오늘은 기록에 남지 않는 작전이다. 새해 첫날 새벽, 떡국 재료를 실은 수송선이 어둠 속에서 길을 잃었다. 봉화 열 곳을 차례대로 켜서 배를 데려와라.',
  notes: [
    '연료는 65초 치뿐이지만, 봉화를 켤 때마다 배가 그 불빛을 타고 와 시간이 늘어난다.',
    '켤 차례는 판마다 다르고, 다음 자리도 미리 알려 준다. 병력을 나눠 먼저 보내 두는 것도 방법이다.',
  ],
  chapter: SIDE_CHAPTER,
  order: 34,
  recommendedLevel: 8,
  startResources: { alloy: 380, ether: 100 },
  baseAlloyPerSecond: 6,
  baseEtherPerSecond: 0.8,
  enemyCap: 80,
  torch: {
    need: 10, start: 65, add: 6, cap: 70, reward: 60,
    foes: [
      team(['en_infantry', 6]),
      team(['en_infantry', 7], ['en_swarmDrone', 5]),
      team(['en_infantry', 8], ['en_raider', 1]),
      team(['en_infantry', 9], ['en_swarmDrone', 6], ['en_crusher', 1]),
      team(['en_infantry', 9], ['en_raider', 2], ['en_lancer', 1]),
      team(['en_infantry', 10], ['en_crusher', 1], ['en_lancer', 2], ['en_mender', 1]),
      team(['en_infantry', 11], ['en_swarmDrone', 8], ['en_crusher', 2], ['en_raider', 1]),
      team(['en_infantry', 12], ['en_crusher', 2], ['en_lancer', 2], ['en_mender', 1]),
      team(['en_infantry', 12], ['en_crusher', 2], ['en_raider', 2], ['en_artillery', 1], ['en_mender', 1]),
      team(['en_infantry', 14], ['en_crusher', 2], ['en_lancer', 3], ['en_mender', 1], ['en_juggernaut', 1]),
    ],
  },
  map: {
    width: 3400,
    height: 1900,
    terrain: {
      contourSeed: 5176,
      biome: 'glassplain',
      blockers: [
        [{ x: 1000, y: 600 }, { x: 1170, y: 560 }, { x: 1230, y: 700 }, { x: 1060, y: 750 }],
        [{ x: 1000, y: 1200 }, { x: 1180, y: 1170 }, { x: 1210, y: 1310 }, { x: 1040, y: 1350 }],
        [{ x: 1760, y: 620 }, { x: 1920, y: 590 }, { x: 1960, y: 730 }, { x: 1800, y: 770 }],
        [{ x: 1750, y: 1160 }, { x: 1920, y: 1150 }, { x: 1940, y: 1290 }, { x: 1780, y: 1310 }],
        [{ x: 2480, y: 640 }, { x: 2640, y: 600 }, { x: 2690, y: 740 }, { x: 2520, y: 780 }],
        [{ x: 2480, y: 1150 }, { x: 2650, y: 1130 }, { x: 2680, y: 1270 }, { x: 2510, y: 1300 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 340, y: 950 }, radius: 95, label: '아군 기지', hp: 4600, turret: { damage: 30, cooldown: 0.85, range: 260 } },
      fire('fA', 820, 360, '갈대밭 봉화'),
      fire('fB', 1480, 280, '북쪽 언덕 봉화'),
      fire('fC', 2180, 330, '바람목 봉화'),
      fire('fD', 2880, 420, '새벽 언덕 봉화'),
      fire('fE', 3060, 950, '동쪽 끝 봉화'),
      fire('fF', 2880, 1490, '모래톱 봉화'),
      fire('fG', 2180, 1580, '무너진 다리 봉화'),
      fire('fH', 1480, 1620, '남쪽 언덕 봉화'),
      fire('fI', 820, 1540, '우물가 봉화'),
      fire('fJ', 1100, 950, '갈림길 봉화'),
      fire('fK', 1720, 950, '한가운데 봉화'),
      fire('fL', 2360, 950, '외딴 바위 봉화'),
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 430, y: 560 }, radius: 60, label: '자재 광맥', captureTime: 6, alloyPerSecond: 2.4 },
      { id: 'ether1', kind: 'etherNode', pos: { x: 430, y: 1340 }, radius: 60, label: '에테르 샘', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'spNW', kind: 'spawn', pos: { x: 1150, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spN', kind: 'spawn', pos: { x: 2520, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spE', kind: 'spawn', pos: { x: 3350, y: 700 }, radius: 50, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 2520, y: 1840 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 1150, y: 1840 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'torch', type: 'torch', label: '봉화 열 곳을 차례대로 켜기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' },
  ],
  waves,
  radioScript: [
    { id: 'n1', trigger: { type: 'time', at: 5 }, who: '하나', text: '금빛 테두리가 뜬 봉화가 지금 차례예요! 거기에 병력을 세우면 불이 붙어요!' },
    { id: 'n2', trigger: { type: 'time', at: 40 }, who: '룩', text: '다음 차례가 어디인지 미리 나옵니다. 몇 기를 먼저 보내 두면 시간을 법니다.' },
    { id: 'n3', trigger: { type: 'time', at: 105 }, who: '벡스', text: '저 녀석들은 불빛만 보면 달려듭니다. 떡국 냄새까지 맡으면 더 올 겁니다.' },
    { id: 'n4', trigger: { type: 'time', at: 200 }, who: '하나', text: '하늘이 조금 밝아진 것 같지 않아요? 불을 켤 때마다 그래요!', tone: 'good' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '수송선이 착륙장을 찾지 못하고 있습니다. 남은 연료는 65초 치입니다.' },
      { who: '하나', text: '그 배에 떡국 떡이 사백 명 치나 실려 있어요! 못 내리면 새해 아침을 굶는다고요!' },
      { who: '룩', text: '옛 봉화가 열두 자리 남아 있습니다. 하나씩 켜면 배가 그 불빛을 따라올 수 있습니다.' },
      { who: '벡스', text: '장작은 어제 쌓아 뒀습니다. 불만 붙이면 됩니다. …달리기는 저 말고 다른 분이 하십시오.' },
    ],
    outro: [
      { who: '관제', text: '수송선이 내렸습니다. 남은 연료는 거의 없었습니다.' },
      { who: '하나', text: '해다! 저기 해 떠요! 다들 새해 복 많이 받으세요!' },
      { who: '룩', text: '떡국은 한 그릇에 한 살입니다. 저는 반 그릇만 먹겠습니다.' },
      { who: '벡스', text: '저는 두 그릇 먹겠습니다. 장작을 제가 다 쌓았습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bTorchSpare', type: 'torchSpare', seconds: 35, label: '남은 시간을 한 번도 35초 아래로 떨어뜨리지 않기', reward: { commanderExp: 140, frontierData: 24 } },
    { id: 'bTorchFast', type: 'finishWithin', seconds: 240, label: '4분 안에 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bTorchBase', type: 'baseHpAbove', ratio: 0.8, label: '기지 내구도 80% 이상으로 승리', reward: { commanderExp: 100, frontierData: 16 } },
  ],
  rewards: { commanderExp: 800, frontierData: 120, firstClearBonus: { commanderExp: 400, frontierData: 75 } },
};

export default mission;
