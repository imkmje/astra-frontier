import type { MissionDef } from '../../engine/types';

/**
 * 13장 마지막 작전: 삼킴. 뿌리에 먹힌 거대 굴벌레 「삼킴」이 마을 광맥을 밑에서 갉아먹고 있다.
 * 광맥 둘레에서 버티면(버티기) 「삼킴」이 광맥을 뚫고 솟아 굴 깊은 곳(동쪽 출구)으로 달아난다(추격, cd_swallower).
 * 「삼킴」은 몇 초마다 땅속으로 잠겨(노릴 수 없다) 나아가다 솟을 때 둘레를 무너뜨린다. 추격하는 동안 길목도 무너진다.
 * 결말: 쓰러진 「삼킴」의 몸속에서 심층족 무늬가 새겨진 돌판이 나온다 — 선주의 무늬와 같다.
 */
const mission: MissionDef = {
  id: 'swallower',
  name: '삼킴',
  chapter: 13,
  enemyBoost: { hp: 0.1, damage: 0.05 },
  briefing:
    '마을 광맥 밑에서 거대한 무언가가 광맥을 갉아먹고 있다. 먼저 광맥 둘레를 지키며 버텨라. 광맥이 다 뚫리면 뿌리에 먹힌 거대 굴벌레 「삼킴」이 솟아올라 굴 깊은 곳으로 달아난다. 출구에 닿기 전에 쓰러뜨려야 한다.',
  notes: [
    '출구는 동쪽 끝의 붉은 X 표시다.',
    '「삼킴」은 몇 초마다 땅속으로 잠겨 노릴 수 없게 되고, 솟을 때 그 자리를 무너뜨린다.',
    '붉은 원에서 떨어져 있다가, 솟은 뒤 잠깐 숨을 고를 때 쳐라.',
  ],
  order: 44,
  recommendedLevel: 18,
  startResources: { alloy: 500, ether: 190 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1315,
      biome: 'canyon',
      blockers: [
        [{ x: 1150, y: 560 }, { x: 1310, y: 540 }, { x: 1330, y: 800 }, { x: 1170, y: 820 }],
        [{ x: 2050, y: 760 }, { x: 2200, y: 740 }, { x: 2220, y: 960 }, { x: 2070, y: 980 }],
        [{ x: 2700, y: 1000 }, { x: 2840, y: 980 }, { x: 2860, y: 1160 }, { x: 2720, y: 1180 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '잠깬터 마을', hp: 7400, turret: { damage: 44, cooldown: 0.8, range: 270 } },
      { id: 'vein', kind: 'waypoint', pos: { x: 900, y: 1250 }, radius: 100, label: '갉아먹히는 마을 광맥' },
      // 「삼킴」이 달아나는 길: 광맥에서 솟아 남쪽 들판을 돌고, 북쪽 굴 어귀를 지나 동쪽 깊은 굴로
      { id: 'w0', kind: 'waypoint', pos: { x: 900, y: 1250 }, radius: 30, label: '「삼킴」' },
      { id: 'w1', kind: 'waypoint', pos: { x: 1500, y: 1500 }, radius: 30 },
      { id: 'w2', kind: 'waypoint', pos: { x: 1800, y: 1100 }, radius: 30 },
      { id: 'w3', kind: 'waypoint', pos: { x: 1650, y: 500 }, radius: 30 },
      { id: 'w4', kind: 'waypoint', pos: { x: 2300, y: 320 }, radius: 30 },
      { id: 'w5', kind: 'waypoint', pos: { x: 2650, y: 700 }, radius: 30 },
      { id: 'w6', kind: 'waypoint', pos: { x: 2500, y: 1400 }, radius: 30 },
      { id: 'exit', kind: 'waypoint', pos: { x: 3100, y: 1550 }, radius: 40, label: '깊은 굴 어귀' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '마을 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1450 }, radius: 60, label: '우물가 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1500, y: 300 }, radius: 60, label: '북쪽 굴 어귀 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 2300, y: 1250 }, radius: 60, label: '갈라진 들판 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 90 }, radius: 50, direction: 'northEast' },
      { id: 'spS', kind: 'spawn', pos: { x: 1300, y: 1740 }, radius: 50, direction: 'south' },
      { id: 'spN', kind: 'spawn', pos: { x: 900, y: 60 }, radius: 50, direction: 'north' },
    ],
    paths: [
      { id: 'flee', points: ['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'exit'] },
    ],
  },
  objectives: [
    { id: 'guard', type: 'holdOut', duration: 170, label: '갉아먹히는 광맥 둘레에서 버티기' },
    { id: 'hunt', type: 'chase', label: '굴 깊은 곳으로 달아나는 「삼킴」 쓰러뜨리기', unitId: 'cd_swallower', pathId: 'flee', speed: 24, delay: 8, warnSeconds: 25,
      escorts: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_jaw', count: 3 }] },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터 마을을 지켜라' },
  ],
  // 광맥 둘레가 갉아먹혀 무너진다. 추격이 시작되면 들판 곳곳이 무너진다
  collapses: [
    { id: 'svVein', pos: 'vein', radius: 110, warn: 3, damage: 150, blockFor: 8, at: 40, every: 45, spread: 200, until: 'guard', spawnWave: 'sh1' },
    { id: 'svField', pos: { x: 2000, y: 900 }, radius: 120, warn: 3, damage: 160, blockFor: 8, after: 'guard', at: 20, every: 26, spread: 700, until: 'hunt' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 120 }, alloy: 360, ether: 130, label: '마을 창고 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 2 }, alloy: 440, ether: 160, label: '추격 보급' },
  ],
  waves: [
    { id: 'sh1', label: '광맥 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 5 }, { unitId: 'cd_jaw', count: 2 }] },
    { id: 's01', label: '굴벌레 떼', trigger: { type: 'time', at: 30 }, spawnPointId: 'spE', targetPointId: 'vein', warningLead: 15,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 's02', label: '북쪽 송곳턱', trigger: { type: 'time', at: 80 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15, tactic: 'flank',
      groups: [{ unitId: 'cd_jaw', count: 5, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.8 }] },
    { id: 's03', label: '광맥을 노리는 거수', trigger: { type: 'time', at: 125 }, spawnPointId: 'spS', targetPointId: 'vein', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_digger', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }] },
    { id: 's04', label: '달아나는 길을 막는 무리', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 20 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_trapper', count: 2, spawnInterval: 1 }] },
    { id: 's05', label: '빈 마을을 노리는 무리', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 45 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 's06', label: '깊은 굴의 감시안', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 80 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_bog', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '마을 광맥 수치가 계속 떨어집니다. 무언가 밑에서 광맥을 통째로 삼키고 있습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 15 }, who: '크쉬르', text: '큰 것. 냄새. 뿌리. 내가. 쫓는다. …같이.' },
    { id: 'r3', trigger: { type: 'time', at: 70 }, who: '모르간', text: '광맥 밑이 텅텅 비어 가요. 저 밑에 굴이 하나 더 생기고 있어요. 엄청 큰 걸로요.' },
    { id: 'r4', trigger: { type: 'time', at: 150 }, who: '오드라', text: '온다. 위로. …크다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 3 }, who: '관제', text: '광맥이 뚫렸습니다! 거대한 굴벌레가 솟습니다. 동쪽 깊은 굴 쪽으로 달아납니다!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 25 }, who: '셀린', text: '저 아이, 원래는 굴을 파 주던 일꾼이에요. 뿌리가 몸속까지 들어갔어요. 이제는 먹기만 해요.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 55 }, who: '크쉬르', text: '잠긴다. 기다린다. 솟는다. 그때. 문다.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'guard', delay: 95 }, who: '벡스', text: '저 덩치가 땅속을 헤엄쳐요! 솟을 때마다 길바닥이 내려앉아요!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '마을 광맥이 밑에서부터 비어 갑니다. 하룻밤 사이에 삼 할이 사라졌습니다.' },
      { who: '오드라', text: '굴벌레. 우리 일꾼. 가장 큰. …먹혔다.' },
      { who: '크쉬르', text: '사냥. 내가. 앞에. 선다.' },
      { who: '룩', text: '광맥을 먹는 벌레라니. 배가 부르면 좀 느려지면 좋겠네요.' },
    ],
    outro: [
      { who: '관제', text: '「삼킴」 쓰러짐. 몸이 돌처럼 굳어 갑니다.' },
      { who: '모르간', text: '배 속에서 뭐가 걸려 나왔어요. 돌판이에요. 무늬가 빽빽하게 새겨져 있어요.' },
      { who: '셀린', text: '심층족 무늬예요. 그런데 이 테두리… 닻 기둥에 새겨진 선주의 무늬랑 똑같아요.' },
      { who: '하나', text: '심층족이랑 선주가 같은 무늬를 썼다고요? 어떻게요?' },
      { who: '오드라', text: '…이어진다. 우리도. 그들도.' },
      { who: '관제', text: '13장 완료. 오드라가 굴 아래로 내려오라고 길을 엽니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bSwFast', type: 'finishWithin', seconds: 660, label: '11분 안에 승리', reward: { commanderExp: 250, frontierData: 40 } },
    { id: 'bSwBase', type: 'baseHpAbove', ratio: 0.6, label: '마을 내구도 60% 이상 지키며 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bSwKills', type: 'kills', count: 35, label: '적 35기 처치', reward: { commanderExp: 230, frontierData: 37 } },
  ],
  rewards: {
    commanderExp: 3100,
    frontierData: 500,
    firstClearBonus: { commanderExp: 1700, frontierData: 310 },
  },
};

export default mission;
