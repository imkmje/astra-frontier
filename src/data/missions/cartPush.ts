import type { MissionDef, WaveDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.147 외전 「수레 밀기」: 정사와 상관없는 놀이 작전. 깃발 싸움에서 진 개척 연합 본대가 청한 설욕전.
 * 들판 한가운데에 솥을 실은 수레가 있다. 곁에 선 병력이 많은 쪽으로 구르고, 상대 쪽 끝까지 밀면 이긴다 (규칙은 engine/push.ts).
 * 상대 부대는 기지로 오지 않고 수레만 노린다. 처음부터 수레 곁에 한 조가 서 있고, 40초마다 새 부대가 한꺼번에 온다. 갈수록 무거워진다.
 */
const EVERY = 40, TEAMS = 18;
const waves: WaveDef[] = Array.from({ length: TEAMS }, (_, i) => {
  const k = i;
  const n: Array<[string, number]> = [
    ['un_rifle', 12 + Math.floor(k / 2)], ['un_shield', 4 + Math.floor(k / 3)], ['un_walker', k < 1 ? 0 : 1 + Math.floor(k / 3)],
    ['un_gunship', k < 2 || k % 2 ? 0 : 3 + Math.floor(k / 4)], ['un_howitzer', k < 4 ? 0 : 1 + Math.floor(k / 5)],
  ];
  return {
    id: `m${i + 1}`, label: `본대 ${i + 1}조`, trigger: { type: 'time', at: 30 + i * EVERY }, spawnPointId: i % 2 ? 'spS' : 'spN', targetPointId: 'mid', warningLead: 8, quiet: i % 2 !== 0,
    groups: n.filter(([, count]) => count > 0).map(([unitId, count]) => ({ unitId, count, spawnInterval: 0.25 })),
  };
});

const mission: MissionDef = {
  id: 'cartPush',
  name: '외전: 수레 밀기',
  briefing:
    '오늘도 기록에 남지 않는 작전이다. 설거지 내기에서 진 본대가 설욕전을 청해 왔다. 들판 한가운데에 큰 솥을 실은 수레가 있다. 이 수레를 상대 식당 문 앞까지 밀어다 놓는 쪽이 이긴다. 솥이 놓인 쪽이 내일 아침밥을 짓는다. 수레는 곁에 선 병력이 많은 쪽으로 구른다.',
  chapter: SIDE_CHAPTER,
  order: 33,
  recommendedLevel: 8,
  startResources: { alloy: 320, ether: 90 },
  baseAlloyPerSecond: 5.5,
  push: { from: 'endW', to: 'endE', radius: 200, speed: 6 },
  enemyCap: 80,
  enemyBoost: { hp: 0.1, damage: 0.1 },
  map: {
    width: 2800,
    height: 1500,
    terrain: {
      contourSeed: 5147,
      biome: 'steppe',
      blockers: [
        [{ x: 1010, y: 300 }, { x: 1170, y: 280 }, { x: 1190, y: 400 }, { x: 1030, y: 420 }],
        [{ x: 1020, y: 1090 }, { x: 1180, y: 1080 }, { x: 1190, y: 1200 }, { x: 1040, y: 1210 }],
        [{ x: 1700, y: 290 }, { x: 1850, y: 300 }, { x: 1840, y: 410 }, { x: 1690, y: 400 }],
        [{ x: 1710, y: 1080 }, { x: 1860, y: 1090 }, { x: 1850, y: 1200 }, { x: 1700, y: 1210 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 760 }, radius: 92, label: '아군 기지', hp: 4400, turret: { damage: 28, cooldown: 0.85, range: 250 } },
      { id: 'endW', kind: 'waypoint', pos: { x: 640, y: 760 }, radius: 60, label: '우리 식당 문' },
      { id: 'mid', kind: 'waypoint', pos: { x: 1440, y: 760 }, radius: 60, garrison: [{ unitId: 'un_rifle', count: 8 }, { unitId: 'un_shield', count: 3 }, { unitId: 'un_walker', count: 1 }] },
      { id: 'endE', kind: 'waypoint', pos: { x: 2240, y: 760 }, radius: 60, label: '상대 식당 문' },
      { id: 'alloy1', kind: 'alloyNode', pos: { x: 620, y: 420 }, radius: 60, label: '자재 광맥', captureTime: 6, alloyPerSecond: 2.4 },
      { id: 'ether1', kind: 'etherNode', pos: { x: 620, y: 1100 }, radius: 60, label: '에테르 샘', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'spN', kind: 'spawn', pos: { x: 2580, y: 520 }, radius: 50, direction: 'northEast' },
      { id: 'spS', kind: 'spawn', pos: { x: 2580, y: 1000 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'push', type: 'push', label: '수레를 상대 식당 문 앞까지 밀기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' },
  ],
  waves,
  radioScript: [
    { id: 'n1', trigger: { type: 'time', at: 4 }, who: '본대 교관', text: '이번에는 설거지가 아니라 아침밥입니다. 사백 명분입니다.' },
    { id: 'n2', trigger: { type: 'time', at: 40 }, who: '룩', text: '수레는 사람 수를 셉니다. 멀리서 쏘는 병력도 원 안에 세워 두십시오.' },
    { id: 'n3', trigger: { type: 'time', at: 120 }, who: '하나', text: '솥이 비어 있어서 다행이에요. 국이 들어 있었으면 다 쏟았을 거예요!' },
    { id: 'n4', trigger: { type: 'time', at: 215 }, who: '벡스', text: '바퀴는 제가 어젯밤에 기름을 쳤습니다. 양쪽으로 똑같이 잘 구릅니다.' },
    { id: 'n5', trigger: { type: 'time', at: 300 }, who: '본대 교관', text: '몸은 다 풀었습니다. 이제 무거운 것들이 밉니다.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '본대 교관', text: '그릇 사백 개는 잊지 않았습니다. 오늘은 갚으러 왔습니다.' },
      { who: '하나', text: '진 쪽이 내일 아침밥이에요! 새벽 네 시에 일어나야 한대요!' },
      { who: '룩', text: '새벽 네 시라. 이 작전은 반드시 이겨야겠군요.' },
      { who: '관제', text: '수레는 곁에 선 병력이 많은 쪽으로 구릅니다. 원 밖에 있는 병력은 세지 않습니다.' },
    ],
    outro: [
      { who: '본대 교관', text: '또 졌습니다. 아침은 무엇으로 하면 됩니까?' },
      { who: '하나', text: '미역국이요! 솥은 방금 문 앞에 갖다 드렸어요.' },
      { who: '벡스', text: '바퀴 하나가 빠졌습니다. …제가 다시 끼우겠습니다. 기름을 너무 많이 쳤습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bCartHold', type: 'cartAbove', at: 0.35, label: '가장 밀린 자리 35% 이상으로 승리', reward: { commanderExp: 130, frontierData: 22 } },
    { id: 'bCartFast', type: 'finishWithin', seconds: 240, label: '4분 안에 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bCartBase', type: 'baseHpAbove', ratio: 0.9, label: '기지 내구도 90% 이상 유지', reward: { commanderExp: 90, frontierData: 15 } },
  ],
  rewards: { commanderExp: 800, frontierData: 120, firstClearBonus: { commanderExp: 400, frontierData: 75 } },
};

export default mission;
