import type { MissionDef } from '../../engine/types';

/**
 * 14장 둘째 작전: 마지막 둥지. 아직 뿌리에 먹히지 않은 오드라의 둥지(알집)를 지킨다 (보호 + 버티기).
 * 둥지가 곧 우리 진지다(playerBase). 미친 무리는 둥지 둘레의 무너진 구멍(fromCollapse)과 먹힌 굴(적 땅속 길) 둘로 몰려온다.
 * 버티기 → 동쪽 먹힌 굴 입구 무너뜨리기(파괴, 먹힌 굴 기습이 그친다) → 마지막 무리 막기(버티기).
 */
const mission: MissionDef = {
  id: 'lastBrood',
  name: '마지막 둥지',
  chapter: 14,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.15, damage: 0.08 },
  briefing:
    '굴 맨 아래, 아직 뿌리에 먹히지 않은 오드라의 마지막 둥지에 닿았다. 둥지에는 알이 가득하다. 둥지를 우리 진지 삼아 지켜라. 먼저 버티고, 그다음 동쪽의 먹힌 굴 입구를 무너뜨려 기습 길을 끊고, 마지막 무리를 막아라.',
  notes: [
    '미친 무리는 둥지 둘레 땅을 무너뜨려 구멍에서 솟고, 먹힌 굴을 타고 북쪽과 남쪽에서 기습한다.',
  ],
  order: 46,
  recommendedLevel: 18,
  startResources: { alloy: 520, ether: 200 },
  baseAlloyPerSecond: 7,
  tunnels: [
    { id: 'teN', a: { x: 3000, y: 260 }, b: { x: 1300, y: 360 }, radius: 90, travel: 4, side: 'enemy', label: '먹힌 굴 (북)' },
    { id: 'teS', a: { x: 3000, y: 1540 }, b: { x: 1260, y: 1460 }, radius: 90, travel: 4, side: 'enemy', label: '먹힌 굴 (남)' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1415,
      biome: 'shadow',
      blockers: [
        [{ x: 1750, y: 380 }, { x: 1900, y: 360 }, { x: 1920, y: 640 }, { x: 1770, y: 660 }],
        [{ x: 1750, y: 1140 }, { x: 1900, y: 1120 }, { x: 1920, y: 1400 }, { x: 1770, y: 1420 }],
        [{ x: 2300, y: 760 }, { x: 2420, y: 740 }, { x: 2440, y: 880 }, { x: 2320, y: 900 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 900, y: 900 }, radius: 110, label: '오드라의 마지막 둥지', hp: 7600, turret: { damage: 46, cooldown: 0.8, range: 280 } },
      { id: 'mouthE', kind: 'core', look: 'burrow', pos: { x: 2700, y: 900 }, radius: 95, label: '동쪽 먹힌 굴 입구', hp: 7000,
        garrison: [{ unitId: 'cd_tentacle', count: 2 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4 }, { unitId: 'cd_spitter', count: 3 }] },
      { id: 'rootE', kind: 'waypoint', pos: { x: 2450, y: 1050 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'rootNE', kind: 'waypoint', pos: { x: 2200, y: 400 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 420, y: 500 }, radius: 60, label: '둥지 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 420, y: 1300 }, radius: 60, label: '알 둘레 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1500, y: 300 }, radius: 60, label: '북쪽 굴 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1500, y: 1500 }, radius: 60, label: '남쪽 굴 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '굴 깊은 곳' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 90 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1710 }, radius: 50, direction: 'southEast' },
      { id: 'spW', kind: 'spawn', pos: { x: 80, y: 900 }, radius: 50, direction: 'west', label: '둥지 뒤 좁은 굴' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'hold1', type: 'holdOut', duration: 200, label: '둥지를 지키며 버티기' },
    { id: 'kill', type: 'destroy', pointId: 'mouthE', label: '동쪽 먹힌 굴 입구 무너뜨리기' },
    { id: 'hold2', type: 'holdOut', duration: 110, label: '마지막 무리 막아 내기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '오드라의 둥지를 지켜라' },
  ],
  collapses: [
    { id: 'lbNE', pos: { x: 1350, y: 650 }, radius: 110, warn: 3, damage: 150, blockFor: 10, at: 45, every: 52, spread: 140, until: 'kill', spawnWave: 'lh1' },
    { id: 'lbSE', pos: { x: 1350, y: 1150 }, radius: 110, warn: 3, damage: 150, blockFor: 10, at: 72, every: 52, spread: 140, until: 'kill', spawnWave: 'lh2' },
    { id: 'lbW', pos: { x: 520, y: 900 }, radius: 100, warn: 3, damage: 140, blockFor: 10, at: 120, every: 75, spread: 120, until: 'hold1', spawnWave: 'lh3' },
    { id: 'lbLast', pos: { x: 1400, y: 900 }, radius: 120, warn: 3, damage: 160, blockFor: 10, after: 'kill', at: 12, every: 32, spread: 420, spawnWave: 'lh4' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 140 }, alloy: 360, ether: 130, label: '오드라의 일꾼들이 모은 광석' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 3 }, alloy: 420, ether: 150, label: '마을에서 내려온 보급' },
  ],
  waves: [
    { id: 'lh1', label: '북쪽 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 5 }, { unitId: 'cd_jaw', count: 2 }] },
    { id: 'lh2', label: '남쪽 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 4 }, { unitId: 'cd_spitter', count: 2 }] },
    { id: 'lh3', label: '둥지 뒤 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spW', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_tendril', count: 4 }, { unitId: 'cd_jaw', count: 1 }] },
    { id: 'lh4', label: '마지막 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_digger', count: 1 }] },
    { id: 'b01', label: '굴 깊은 곳의 무리', trigger: { type: 'time', at: 30 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'b02', label: '먹힌 굴(북)의 기습', trigger: { type: 'time', at: 75 }, tunnelId: 'teN', spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_jaw', count: 5, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 2, spawnInterval: 0.8 }] },
    { id: 'b03', label: '알집을 노리는 거수', trigger: { type: 'time', at: 120 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_digger', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_eggsac', count: 1 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'b04', label: '먹힌 굴(남)의 기습', trigger: { type: 'time', at: 160 }, tunnelId: 'teS', spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_inker', count: 3, spawnInterval: 0.8 }] },
    { id: 'b05', label: '둥지를 둘러싸는 무리', trigger: { type: 'time', at: 195 }, tunnelId: 'teN', spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_trapper', count: 1 }] },
    { id: 'b06', label: '입구를 지키는 무리', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 25 }, spawnPointId: 'spE', targetPointId: 'mouthE', warningLead: 14,
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_spitter', count: 4, spawnInterval: 0.8 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'b07', label: '빈 둥지를 노리는 기습', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 85 }, tunnelId: 'teS', spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_jaw', count: 5, spawnInterval: 0.4 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'b08', label: '마지막 무리', trigger: { type: 'afterObjective', objectiveId: 'kill', delay: 30 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.8 }] },
    { id: 'b09', label: '등 뒤의 무리', trigger: { type: 'afterObjective', objectiveId: 'kill', delay: 65 }, spawnPointId: 'spW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '둥지 둘레 땅이 얇습니다. 곳곳이 무너질 수 있습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 20 }, who: '셀린', text: '알을 하나 짚어 봤어요. 따뜻해요. 살아 있어요. 아직은.' },
    { id: 'r3', trigger: { type: 'time', at: 70 }, who: '하나', text: '북쪽 굴에서 땅을 파는 소리가 다가와요! 먹힌 굴로 기습해요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'time', at: 110 }, who: '오드라', text: '아이들. 깨지 마라. 아직. …아직.' },
    { id: 'r5', trigger: { type: 'time', at: 170 }, who: '로건', text: '알 몇 개에 금이 갔다. 셀린이랑 흙으로 덮어 두고 있어. 조금만 더 버텨 다오.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 2 }, who: '관제', text: '기습 길의 근원을 찾았습니다. 동쪽 먹힌 굴 입구입니다. 무너뜨리면 기습이 그칩니다.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 35 }, who: '모르간', text: '입구 천장을 받친 뿌리를 끊으면 저절로 내려앉아요. 그다음엔 아무도 못 지나가요.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'kill', delay: 2 }, who: '관제', text: '먹힌 굴 입구 붕괴. 그러나 둥지 앞 땅이 크게 울립니다. 마지막 무리입니다.', tone: 'warn' },
    { id: 'r5b', trigger: { type: 'time', at: 140 }, who: '오연', text: '종을 쳐서 미친 것들을 겁줄 수는 있지. 알 속 아이들은 놀라지 않게 살살 치겠네.' },
    { id: 'r9', trigger: { type: 'afterObjective', objectiveId: 'kill', delay: 50 }, who: '크쉬르', text: '냄새. 많다. …괜찮다. 다. 문다.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '굴 맨 아래, 오드라의 둥지입니다. 알이 수백 개 넘게 있습니다.' },
      { who: '오드라', text: '마지막. 둥지. 다른 것은. 다. 먹혔다.' },
      { who: '셀린', text: '이 아이들이 깨어날 때까지만 지키면 돼요. 그 뒤엔 오드라가 아이들을 데리고 옮길 수 있어요.' },
      { who: '룩', text: '알을 지키는 군대라니. 연합 교본엔 없는 작전이겠네요.' },
    ],
    outro: [
      { who: '관제', text: '마지막 무리 격퇴. 둥지 둘레가 조용해졌습니다.' },
      { who: '셀린', text: '알이 깨기 시작했어요. 하나, 둘… 눈이 핏빛이 아니에요. 맑아요.' },
      { who: '오드라', text: '…고맙다. 아이들. 산다.' },
      { who: '하나', text: '그런데 둥지 동쪽 벽 너머에서 큰 소리가 나요. 오드라를 부르는 소리 같아요.' },
      { who: '오드라', text: '자매다. 먹혔다. …검은 젖줄.' },
    ],
  },
  bonusObjectives: [
    { id: 'bLbFast', type: 'finishWithin', seconds: 720, label: '12분 안에 승리', reward: { commanderExp: 250, frontierData: 40 } },
    { id: 'bLbBase', type: 'baseHpAbove', ratio: 0.65, label: '둥지 내구도 65% 이상 지키며 승리', reward: { commanderExp: 230, frontierData: 38 } },
    { id: 'bLbKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 240, frontierData: 39 } },
  ],
  rewards: {
    commanderExp: 3200,
    frontierData: 520,
    firstClearBonus: { commanderExp: 1800, frontierData: 320 },
  },
};

export default mission;
