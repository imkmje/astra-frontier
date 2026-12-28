import type { MissionDef, WaveDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.137 외전 「깃발 싸움」: 정사와 상관없는 놀이 작전. 개척 연합 본대와 벌이는 합동 훈련.
 * 깃발 셋을 두고 겨룬다. 가진 깃발 하나마다 초당 1점, 먼저 700점을 채우는 쪽이 이긴다 (규칙은 engine/race.ts).
 * 상대 부대는 기지로 오지 않고 깃발만 노린다. 28초마다 새 부대가 오고, 갈수록 무거워진다.
 */
const LANES = [['spE', 'flagC'], ['spN', 'flagN'], ['spS', 'flagS']] as const;
/** 첫 세 조는 시작하자마자 깃발마다 하나씩, 그 뒤로는 EVERY 초마다 한 조씩 */
const EVERY = 28, TEAMS = 34;
const waves: WaveDef[] = Array.from({ length: TEAMS }, (_, i) => {
  const [spawnPointId, targetPointId] = LANES[(i < 3 ? i : i + Math.floor(i / 3)) % 3], k = Math.max(0, i - 2);
  const n: Array<[string, number]> = [
    ['un_rifle', i < 3 ? 6 : 8 + Math.floor(k / 3)], ['un_shield', i < 3 ? 1 : 1 + Math.floor(k / 4)], ['un_walker', k < 2 ? 0 : 1 + Math.floor((k - 2) / 4)],
    ['un_gunship', k % 2 ? 0 : k < 4 ? 0 : 3 + Math.floor(k / 6)], ['un_howitzer', k < 5 ? 0 : 1 + Math.floor(k / 9)],
  ];
  return {
    id: `m${i + 1}`, label: `본대 ${i + 1}조`, trigger: { type: 'time', at: i < 3 ? 2 : 44 + (i - 3) * EVERY }, spawnPointId, targetPointId, warningLead: 6, quiet: i % 4 !== 0,
    groups: n.filter(([, count]) => count > 0).map(([unitId, count]) => ({ unitId, count, spawnInterval: 0.4 })),
  };
});

const mission: MissionDef = {
  id: 'flagMatch',
  name: '외전: 깃발 싸움',
  briefing:
    '오늘은 기록에 남지 않는 작전이다. 개척 연합 본대가 합동 훈련을 청해 왔다. 들판에 깃발 셋을 세워 두고, 먼저 700점을 채우는 쪽이 이긴다.',
  notes: [
    '깃발은 가지고 있는 동안 하나마다 초당 1점이다. 어느 쪽이든 560점을 넘기면 점수가 두 배로 오른다.',
    '상대는 기지를 건드리지 않고 깃발만 노리니, 지킬 병력과 빼앗을 병력을 나눠라.',
  ],
  chapter: SIDE_CHAPTER,
  order: 32,
  recommendedLevel: 8,
  startResources: { alloy: 320, ether: 90 },
  baseAlloyPerSecond: 5.5,
  race: { goal: 700 },
  enemyCap: 80,
  enemyBoost: { hp: 0.05, damage: 0.05 },
  map: {
    width: 2800,
    height: 1500,
    terrain: {
      contourSeed: 5137,
      biome: 'steppe',
      blockers: [
        [{ x: 930, y: 560 }, { x: 1080, y: 530 }, { x: 1110, y: 640 }, { x: 960, y: 680 }],
        [{ x: 930, y: 900 }, { x: 1090, y: 880 }, { x: 1100, y: 1000 }, { x: 950, y: 1010 }],
        [{ x: 1760, y: 540 }, { x: 1900, y: 560 }, { x: 1890, y: 680 }, { x: 1750, y: 650 }],
        [{ x: 1770, y: 890 }, { x: 1910, y: 880 }, { x: 1920, y: 1000 }, { x: 1780, y: 1010 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 300, y: 760 }, radius: 92, label: '아군 기지', hp: 4400, turret: { damage: 28, cooldown: 0.85, range: 250 } },
      { id: 'flagN', kind: 'relic', relic: 'flag', pos: { x: 1400, y: 270 }, radius: 95, label: '북쪽 깃발', captureTime: 7 },
      { id: 'flagC', kind: 'relic', relic: 'flag', pos: { x: 1400, y: 770 }, radius: 95, label: '가운데 깃발', captureTime: 7 },
      { id: 'flagS', kind: 'relic', relic: 'flag', pos: { x: 1400, y: 1250 }, radius: 95, label: '남쪽 깃발', captureTime: 7 },
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 640, y: 480 }, radius: 60, label: '자재 광맥', captureTime: 6, alloyPerSecond: 2.4 },
      { id: 'ether1', kind: 'etherNode', pos: { x: 640, y: 1060 }, radius: 60, label: '에테르 샘', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'spN', kind: 'spawn', pos: { x: 2560, y: 300 }, radius: 50, direction: 'northEast' },
      { id: 'spE', kind: 'spawn', pos: { x: 2560, y: 770 }, radius: 50, direction: 'east' },
      { id: 'spS', kind: 'spawn', pos: { x: 2560, y: 1230 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'race', type: 'race', label: '상대보다 먼저 700점 채우기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' },
  ],
  waves,
  radioScript: [
    { id: 'n1', trigger: { type: 'time', at: 4 }, who: '본대 교관', text: '훈련탄이라고 봐주지는 않습니다. 맞은 병력은 들것에 실려 식당으로 갑니다.' },
    { id: 'n2', trigger: { type: 'time', at: 45 }, who: '룩', text: '세 곳을 다 가질 필요는 없습니다. 두 곳이면 앞섭니다. 셈은 정직하지요.' },
    { id: 'n3', trigger: { type: 'time', at: 125 }, who: '하나', text: '벌써 식당이 붐빈대요. 맞은 척하고 먼저 간 사람도 있다던데요?' },
    { id: 'n4', trigger: { type: 'time', at: 230 }, who: '벡스', text: '깃대는 제가 세웠습니다. 부러뜨린 쪽이 다시 세우기로 했습니다.' },
    { id: 'n5', trigger: { type: 'time', at: 350 }, who: '본대 교관', text: '몸은 다 풀었습니다. 이제 무거운 것들이 나갑니다.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '본대 교관', text: '개척 전선이 그렇게 잘 싸운다기에, 직접 보러 왔습니다.' },
      { who: '하나', text: '진 쪽이 저녁 설거지예요! 그릇이 사백 개래요!' },
      { who: '룩', text: '사백 개라. 갑자기 이 작전이 아주 중요해졌군요.' },
      { who: '관제', text: '깃발을 가지고 있는 동안에만 점수가 오릅니다. 빼앗는 것보다 지키는 것이 일입니다.' },
    ],
    outro: [
      { who: '본대 교관', text: '졌습니다. 그런데 설거지는 정말로 합니까?' },
      { who: '하나', text: '정말로 해요! 앞치마는 저기 있어요.' },
      { who: '벡스', text: '깃대 하나가 부러졌습니다. …제가 다시 세우겠습니다. 우리 쪽이 그랬습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFlagAll', type: 'holdPoints', pointIds: ['flagN', 'flagC', 'flagS'], label: '깃발 셋을 한꺼번에 차지하기', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bFlagLead', type: 'rivalUnder', points: 200, label: '상대를 200점 아래로 묶고 승리', reward: { commanderExp: 140, frontierData: 24 } },
    { id: 'bFlagFast', type: 'finishWithin', seconds: 300, label: '5분 안에 승리', reward: { commanderExp: 120, frontierData: 20 } },
  ],
  rewards: { commanderExp: 800, frontierData: 120, firstClearBonus: { commanderExp: 400, frontierData: 75 } },
};

export default mission;
