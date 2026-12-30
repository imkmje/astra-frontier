import type { MissionDef } from '../../engine/types';

/**
 * 17장 마지막 작전 (5.45): 안쪽 문지기. 소리가 가장 큰 자리를 문지기 「세른」이 지킨다.
 * 앞의 거울탑 둘을 이으면 세른이 나온다(보스). 세른이 선 자리는 무너진 벽 너머다: 벽을 부수면 가깝지만 적도 곧장 온다.
 * 이야기 기준: docs/story/phase4-ch17-20.md (세른이 지키는 것이 누구인지 말하지 않는다)
 */
const mission: MissionDef = {
  id: 'innerWarden',
  name: '안쪽 문지기',
  chapter: 17,
  order: 56,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '두드리는 소리가 가장 큰 자리에 거대한 문지기가 서 있다. 성소에서 만난 아르콘과 닮았다. 앞을 비추는 거울탑 둘을 이으면 문지기 「세른」이 움직인다. 어느 쪽에서 싸울지 정하라.',
  notes: [
    '세른은 보호막이 두껍고 파편 수호체를 계속 부른다.',
    '가운데 벽을 부수면 곧장 맞붙고, 그대로 두면 위아래로 돌아와야 한다.',
  ],
  startResources: { alloy: 600, ether: 270 },
  baseAlloyPerSecond: 10.5,
  baseEtherPerSecond: 1.1,
  map: {
    width: 3000,
    height: 1600,
    terrain: {
      contourSeed: 1756,
      biome: 'corridor',
      blockers: [
        [{ x: 700, y: 730 }, { x: 850, y: 710 }, { x: 870, y: 880 }, { x: 720, y: 900 }],
        [{ x: 1500, y: 600 }, { x: 1640, y: 590 }, { x: 1650, y: 720 }, { x: 1510, y: 730 }],
        [{ x: 1500, y: 880 }, { x: 1650, y: 870 }, { x: 1640, y: 1010 }, { x: 1510, y: 1010 }],
        // 문지기 앞의 옛 벽 (가운데가 무너져 얇다)
        [{ x: 2050, y: 330 }, { x: 2190, y: 310 }, { x: 2200, y: 710 }, { x: 2060, y: 710 }],
        [{ x: 2060, y: 890 }, { x: 2200, y: 890 }, { x: 2190, y: 1290 }, { x: 2050, y: 1270 }],
      ],
      gates: [
        { id: 'wall', kind: 'wall', pointId: 'wallPt', poly: [{ x: 2080, y: 700 }, { x: 2180, y: 700 }, { x: 2180, y: 900 }, { x: 2080, y: 900 }] },
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 270, y: 800 }, radius: 100, label: '회랑 진지', hp: 13000, turret: { damage: 74, cooldown: 0.8, range: 300 } },
      { id: 'mirrorN', kind: 'relic', relic: 'mirror', links: ['mirrorS'], pos: { x: 1330, y: 380 }, radius: 75, label: '북쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_spear', count: 4 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'mirrorS', kind: 'relic', relic: 'mirror', pos: { x: 1330, y: 1220 }, radius: 75, label: '남쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_grasp', count: 2 }, { unitId: 'en_voice', count: 3 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'wallPt', kind: 'waypoint', pos: { x: 2130, y: 800 }, radius: 80, label: '무너진 벽', hp: 9000 },
      { id: 'seat', kind: 'waypoint', pos: { x: 2580, y: 800 }, radius: 130, label: '소리가 나는 자리' },
      { id: 'front', kind: 'waypoint', pos: { x: 1300, y: 800 }, radius: 90, label: '빛길 한가운데' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 420 }, radius: 60, label: '회랑 광맥', captureTime: 6, alloyPerSecond: 2.5 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1190 }, radius: 60, label: '고인 빛', captureTime: 6, etherPerSecond: 1.8 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1790, y: 1290 }, radius: 60, label: '벽 아래 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1790, y: 310 }, radius: 60, label: '홈에 남은 빛', captureTime: 10, etherPerSecond: 2.2 },
      { id: 'spE', kind: 'spawn', pos: { x: 2920, y: 800 }, radius: 55, direction: 'east', label: '회랑 끝' },
      { id: 'spN', kind: 'spawn', pos: { x: 1750, y: 80 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1750, y: 1520 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  winds: [{ from: 'east', at: 160, every: 170, warn: 10 }],
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'mirrorN', label: '북쪽 거울탑 차지하기' },
    { id: 'capS', type: 'capture', pointId: 'mirrorS', label: '남쪽 거울탑 차지하기' },
    { id: 'warden', type: 'bossRush', label: '안쪽 문지기 「세른」 멈추기', targetPointId: 'front',
      stages: [{ unitId: 'en_warden', label: '안쪽 문지기 「세른」', spawnAt: 'seat', intermission: 40, escorts: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_spear', count: 4 }] }] },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '회랑 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 340, ether: 160, label: '다리를 건너온 보급' },
    { id: 's2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 520, ether: 220, label: '문지기 앞 보급' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 150 }, alloy: 480, ether: 200, label: '회랑을 건너온 보급' },
  ],
  waves: [
    { id: 'w1', label: '세른이 보낸 파편', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_shard', count: 12, spawnInterval: 0.35 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 'w2', label: '따라온 허기', trigger: { type: 'time', at: 135 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'w3', label: '북쪽 탑을 되찾는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 30 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.35 }] },
    { id: 'w4', label: '남쪽 탑을 노리는 손', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 20 }, spawnPointId: 'spS', targetPointId: 'mirrorS', warningLead: 14,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 0.8 }] },
    { id: 'w5', label: '세른을 돕는 행렬', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 110 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 2, spawnInterval: 1.5 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.3 }] },
    { id: 'w6', label: '소리에 끌린 손', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 190 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_grasp', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '하나', text: '저 문지기, 아르콘이랑 짝이에요. 3장 끝에서 아르콘이 보낸 신호를 받은 게 저거였어요.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 6 }, who: '벡스', text: '가운데 벽은 얇습니다. 병력을 고르고 벽을 누르면 부숩니다. 지름길이 필요하면요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 4 }, who: '관제', text: '문지기가 움직입니다. 40초 뒤 도착. 빛길 위에서 맞으면 유리합니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 60 }, who: '세른', text: '…물러가라. …놓치게 하지 마라.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 70 }, who: '하나', text: '놓치다니, 뭘요? …저것도 우리를 미워하는 게 아니에요. 뭔가를 지키고 있어요.' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '여기예요. 소리가 제일 커요. 그런데… 두드리는 사람이 없어요.' },
      { who: '룩', text: '두드리는 이는 없고, 지키는 이는 있군요.' },
      { who: '관제', text: '문지기 하나. 성소의 아르콘과 같은 형식입니다. 응답을 요청했지만 물러가라는 말만 되풀이합니다.' },
      { who: '이레', text: '명령대로 지키는 자를 나는 하나 아오. 그 고집은 말로 안 풀리오.' },
    ],
    outro: [
      { who: '관제', text: '문지기 정지. 두드리는 소리는… 그대로입니다. 멎지 않았습니다.' },
      { who: '하나', text: '세른에게 남은 신호를 읽었어요. 아르콘이 보낸 경고예요. 「건드리지 마라. 놓치게 하지 마라.」' },
      { who: '룩', text: '우리는 답을 들으러 왔는데, 문지기를 쓰러뜨리고 질문만 얻었군요.' },
      { who: '모르간', text: '저기, 회랑 끝이 열려요. 도시가 보여요. 지붕이 전부 거울인데… 캄캄해요.' },
      { who: '헬리아', text: '노래에 나오는 곳이라오. 우리가 떠나온 곳. …그런데 해가, 해가 어디 갔소.' },
      { who: '관제', text: '17장 작전 완료. 두드리는 소리의 출처, 미확인. 도시를 조사합니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bIwFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 290, frontierData: 50 } },
    { id: 'bIwBase', type: 'baseHpAbove', ratio: 0.55, label: '진지 내구도 55% 이상 지키며 승리', reward: { commanderExp: 260, frontierData: 44 } },
    { id: 'bIwKills', type: 'kills', count: 57, label: '적 57기 처치', reward: { commanderExp: 270, frontierData: 47 } },
  ],
  rewards: { commanderExp: 4400, frontierData: 690, firstClearBonus: { commanderExp: 2400, frontierData: 440 } },
};

export default mission;
