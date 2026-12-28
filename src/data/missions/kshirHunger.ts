import type { MissionDef } from '../../engine/types';

/**
 * 15장 첫 작전 (5.11): 크쉬르의 허기. 크쉬르가 떠났던 옛 사냥 무리가 굶주림의 뿌리에 먹혀 돌아왔다.
 * 굴을 따라 마을 쪽 수직굴로 오르는 사냥 무리 셋을 막고(요격, 경로 끝에 닿으면 통과), 굴이 무너지기 전에
 * 오드라가 열어 둔 남동쪽 굴로 빠져나간다(철수). 철수가 시작되면 굴 곳곳이 무너지고(collapses), 오드라의 지름길(tunnel)이 열린다.
 * 크쉬르: 「…배고프다. 나도. 하지만. 참는다.」
 */
const mission: MissionDef = {
  id: 'kshirHunger',
  name: '크쉬르의 허기',
  chapter: 15,
  enemyBoost: { hp: 1.05, damage: 0.7 },
  briefing:
    '크쉬르가 떠나온 옛 사냥 무리가 굶주림의 뿌리에 먹혀 돌아왔다. 세 무리가 굴을 따라 마을로 이어진 수직굴을 향해 달린다. 셋 모두 막아라. 다 막으면 굴이 무너지기 시작한다. 오드라가 열어 둔 남동쪽 굴로 병력을 빼내라.',
  notes: [
    '수직굴에 닿는 짐승이 여덟을 넘으면 마을이 위험하다.',
    '남동쪽 굴(푸른 원)로 빠져나가는 데에는 시간제한이 있다. 오드라의 지름길이 그때 열린다.',
    '붉은 원은 곧 무너진다.',
  ],
  order: 48,
  recommendedLevel: 19,
  startResources: { alloy: 540, ether: 200 },
  baseAlloyPerSecond: 7,
  tunnels: [
    // 사냥 무리가 쓰는 굴: 북동쪽 깊은 굴에서 가운데 굴방으로 솟는다
    { id: 'packWay', a: { x: 3000, y: 300 }, b: { x: 1750, y: 520 }, radius: 70, travel: 3, side: 'enemy', label: '사냥 무리의 굴' },
    // 철수가 시작되면 열리는 오드라의 지름길
    { id: 'odraWay', a: { x: 760, y: 1380 }, b: { x: 2350, y: 1450 }, radius: 80, travel: 3, openAfter: 'hunt', label: '오드라의 지름길' },
  ],
  collapses: [
    // 사냥 중에도 가끔 굴이 흔들린다
    { id: 'early', pos: 'midHall', radius: 120, warn: 3, damage: 140, blockFor: 6, at: 150, every: 50, spread: 320, until: 'hunt' },
    // 철수: 굴 곳곳이 잇달아 무너진다
    { id: 'fallW', pos: 'midHall', radius: 130, warn: 2.5, damage: 180, blockFor: 8, after: 'hunt', at: 6, every: 12, spread: 520, spawnWave: 'holeWorms' },
    { id: 'fallE', pos: 'eastHall', radius: 120, warn: 2.5, damage: 180, blockFor: 8, after: 'hunt', at: 10, every: 14, spread: 420 },
    { id: 'fallExit', pos: 'exitHall', radius: 110, warn: 3, damage: 160, blockFor: 6, after: 'hunt', at: 40, every: 14, spread: 380 },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1511,
      biome: 'shadow',
      blockers: [
        [{ x: 1000, y: 260 }, { x: 1180, y: 240 }, { x: 1200, y: 620 }, { x: 1020, y: 640 }],
        [{ x: 1000, y: 1140 }, { x: 1180, y: 1120 }, { x: 1200, y: 1420 }, { x: 1020, y: 1440 }],
        [{ x: 2100, y: 760 }, { x: 2280, y: 740 }, { x: 2300, y: 1080 }, { x: 2120, y: 1100 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 굴 어귀 진지', hp: 7000, turret: { damage: 46, cooldown: 0.8, range: 280 } },
      { id: 'shaft', kind: 'waypoint', pos: { x: 170, y: 400 }, radius: 70, label: '마을로 오르는 수직굴' },
      { id: 'gate', kind: 'waypoint', pos: { x: 560, y: 840 }, radius: 50 },
      { id: 'midHall', kind: 'waypoint', pos: { x: 1500, y: 900 }, radius: 60, label: '가운데 굴방' },
      { id: 'northHall', kind: 'waypoint', pos: { x: 1600, y: 380 }, radius: 50 },
      { id: 'southHall', kind: 'waypoint', pos: { x: 1550, y: 1450 }, radius: 50 },
      { id: 'eastHall', kind: 'waypoint', pos: { x: 2500, y: 600 }, radius: 50, label: '동쪽 굴방' },
      { id: 'exitHall', kind: 'waypoint', pos: { x: 2750, y: 1500 }, radius: 60, label: '오드라가 열어 둔 굴' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 1420 }, radius: 60, label: '굴 어귀 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 700, y: 420 }, radius: 60, label: '굴 어귀 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 1150 }, radius: 60, label: '굴방 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2600, y: 1000 }, radius: 60, label: '깊은 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spNE', kind: 'spawn', pos: { x: 3080, y: 160 }, radius: 60, direction: 'northEast', label: '깊은 굴' },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
    ],
    paths: [
      // 사냥 무리는 굴을 따라 수직굴로 달린다. 끝에 닿으면 통과
      { id: 'huntN', points: ['spNE', 'eastHall', 'northHall', 'gate', 'shaft'] },
      { id: 'huntC', points: ['spE', 'midHall', 'gate', 'shaft'] },
      { id: 'huntS', points: ['spSE', 'southHall', 'midHall', 'gate', 'shaft'] },
    ],
  },
  objectives: [
    { id: 'hunt', type: 'intercept', waveIds: ['pack1', 'pack2', 'pack3'], maxLeaks: 8, label: '옛 사냥 무리 셋 막기 (수직굴 통과 8마리까지)' },
    { id: 'out', type: 'escape', label: '굴이 무너지기 전에 남동쪽 굴로 빠져나가기', zone: { pos: { x: 2750, y: 1500 }, radius: 140 }, timeLimit: 300, need: 10, hero: true, tunnel: true },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 굴 어귀 진지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 170 }, alloy: 380, ether: 140, label: '잠깬터 보급' },
    { id: 'sup2', trigger: { type: 'time', at: 330 }, alloy: 420, ether: 150, label: '오드라의 둥지가 보낸 광석' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'hunt', delay: 2 }, alloy: 460, ether: 160, label: '철수 엄호 보급' },
  ],
  waves: [
    // 요격 대상: 크쉬르의 옛 사냥 무리 셋
    { id: 'pack1', label: '첫째 사냥 무리', trigger: { type: 'time', at: 90 }, spawnPointId: 'spE', pathId: 'huntC', warningLead: 20,
      groups: [{ unitId: 'cd_jaw', count: 8, spawnInterval: 0.35 }, { unitId: 'cd_thrower', count: 4, spawnInterval: 0.6 }, { unitId: 'cd_trapper', count: 1 }] },
    { id: 'pack2', label: '둘째 사냥 무리', trigger: { type: 'time', at: 220 }, spawnPointId: 'spNE', pathId: 'huntN', warningLead: 18,
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 10, spawnInterval: 0.35 }, { unitId: 'cd_thrower', count: 4, spawnInterval: 0.6 }, { unitId: 'cd_trapper', count: 2, spawnInterval: 1 }] },
    { id: 'pack3', label: '셋째 사냥 무리 · 무리의 우두머리', trigger: { type: 'time', at: 370 }, spawnPointId: 'spSE', pathId: 'huntS', warningLead: 20,
      groups: [{ unitId: 'cd_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_jaw', count: 12, spawnInterval: 0.35 }, { unitId: 'cd_thrower', count: 5, spawnInterval: 0.6 }, { unitId: 'cd_trapper', count: 2, spawnInterval: 1 }] },
    // 진지를 노리는 무리
    { id: 'k01', label: '사냥 무리의 굴로 솟은 송곳턱', trigger: { type: 'time', at: 130 }, spawnPointId: 'spNE', tunnelId: 'packWay', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_jaw', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_eye', count: 1 }] },
    { id: 'k02', label: '미친 굴벌레 떼', trigger: { type: 'time', at: 290 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'cd_worm', count: 12, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 'k03', label: '덫거미 둥지', trigger: { type: 'time', at: 440 }, spawnPointId: 'spNE', tunnelId: 'packWay', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_trapper', count: 3, spawnInterval: 1 }, { unitId: 'cd_thrower', count: 4, spawnInterval: 0.6 }, { unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }] },
    // 철수 길을 막는 무리
    { id: 'k04', label: '철수 길을 막는 대턱', trigger: { type: 'afterObjective', objectiveId: 'hunt', delay: 15 }, spawnPointId: 'spSE', targetPointId: 'exitHall', warningLead: 10, tactic: 'muster',
      groups: [{ unitId: 'cd_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_jaw', count: 8, spawnInterval: 0.3 }] },
    { id: 'k05', label: '뒤쫓는 투척꾼', trigger: { type: 'afterObjective', objectiveId: 'hunt', delay: 60 }, spawnPointId: 'spE', targetPointId: 'exitHall', warningLead: 12,
      groups: [{ unitId: 'cd_thrower', count: 5, spawnInterval: 0.6 }, { unitId: 'cd_trapper', count: 2, spawnInterval: 1 }] },
    // 무너진 구멍에서 솟는 굴벌레 (무너질 때마다)
    { id: 'holeWorms', label: '무너진 구멍의 굴벌레', trigger: { type: 'time', at: 0 }, spawnPointId: 'midHall', targetPointId: 'exitHall', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_worm', count: 3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '굴 깊은 곳에서 무리 셋이 움직입니다. 셋 다 마을 수직굴로 향합니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 60 }, who: '크쉬르', text: '…냄새. 안다. 같이 사냥했다. 오래전.' },
    { id: 'r3', trigger: { type: 'time', at: 100 }, who: '룩', text: '저 짐승들, 크쉬르의 형제였답니다. 쏘기 전에 한 번만 생각하죠. 그리고 쏩시다. 마을엔 애들이 있으니까.' },
    { id: 'r4', trigger: { type: 'time', at: 240 }, who: '크쉬르', text: '…배고프다. 나도. 하지만. 참는다.', tone: 'warn' },
    { id: 'r4b', trigger: { type: 'time', at: 270 }, who: '스카디', text: '크쉬르 냄새가 흔들린다. 옆에 서라. 사냥꾼은 혼자 참게 두는 게 아니다.' },
    { id: 'r5', trigger: { type: 'time', at: 300 }, who: '로건', text: '크쉬르, 괜찮나? 숨이 거칠군. …물러나 있어도 된다. 아무도 뭐라 안 해.' },
    { id: 'r6', trigger: { type: 'time', at: 360 }, who: '크쉬르', text: '…아니. 내가. 끝낸다. 형제들. 배고픈 채로. 두지 않는다.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'hunt', delay: 2 }, who: '오드라', text: '굴이. 무너진다. 아래로. 와라. 길. 열었다.', tone: 'warn' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'hunt', delay: 8 }, who: '모르간', text: '천장 버팀이 다 나갔어요! 서쪽 굴 어귀에 오드라의 지름길이 열렸어요. 그리로 건너가요!', tone: 'warn' },
    { id: 'r9', trigger: { type: 'afterObjective', objectiveId: 'hunt', delay: 110 }, who: '벡스', text: '내가 폭약 안 쓰고도 굴이 무너지는 날이 오네. 좀 서운한데.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '「굴의 어미」의 둥지는 지켰습니다. 그런데 더 깊은 굴에서 다른 무리가 올라옵니다. 사냥 무리입니다.' },
      { who: '오드라', text: '크쉬르의. 무리. 옛날. 함께였다.' },
      { who: '크쉬르', text: '…떠났다. 내가. 배고픔이. 싫어서. 그들은. 남았다.' },
      { who: '셀린', text: '뿌리가 사냥꾼들의 허기를 붙잡았어요. 원래 갖고 있던 허기를 더 크게 키운 거예요. 그래서 이렇게 빨리 먹혔어요.' },
      { who: '하나', text: '셋 다 마을 수직굴로 가요. 저 길 끝이 잠깬터 우물 바로 밑이에요!' },
    ],
    outro: [
      { who: '관제', text: '전 부대 철수 완료. 뒤쪽 굴이 다 내려앉았습니다. 사냥 무리는 더 올라오지 못합니다.' },
      { who: '크쉬르', text: '…셋. 이름. 기억한다. 나만.' },
      { who: '룩', text: '그럼 우리도 기억하죠. 이름 알려 주면 로건이 적어 둘 거예요.' },
      { who: '로건', text: '적었다. 크쉬르, 오늘 하루 잘 참았다.' },
      { who: '오드라', text: '더. 아래. 우르샤가. 아프다. 오래. 아팠다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bKhNoLeak', type: 'noLeaks', objectiveId: 'hunt', label: '사냥 무리를 한 마리도 수직굴에 올려 보내지 않기', reward: { commanderExp: 240, frontierData: 40 } },
    { id: 'bKhFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bKhKills', type: 'kills', count: 65, label: '적 65기 처치', reward: { commanderExp: 230, frontierData: 38 } },
  ],
  rewards: {
    commanderExp: 3450,
    frontierData: 545,
    firstClearBonus: { commanderExp: 1700, frontierData: 320 },
  },
};

export default mission;
