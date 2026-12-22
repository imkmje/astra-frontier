import type { MissionDef } from '../../engine/types';

/**
 * 17장 첫 작전 (5.45): 문 두드리는 밤. 닫힌 하늘문 앞. 거울탑 셋을 이어 문을 짧게 열 빛을 모으고, 열릴 때까지 버틴다.
 * 파수대는 문을 지키라는 명령대로 막아선다. 빛에 끌린 허기 무리도 섞여 온다.
 * 이야기 기준: docs/story/phase4-ch17-20.md (소리의 정체를 짐작해 말하지 않는다)
 */
const mission: MissionDef = {
  id: 'knockNight',
  name: '문 두드리는 밤',
  chapter: 17,
  order: 54,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '닫힌 하늘문 안쪽에서 누군가 두드린다. 느리게 두 번, 한 번 쉬고, 다시 두 번. 선주의 방에 새겨진 무늬와 같은 박자다. 함정일 수 있어 문은 짧게만 연다. 문 둘레의 거울탑 셋을 이어 빛을 모으고, 문이 열릴 때까지 문 앞을 지켜라. 문을 지키라는 명령을 받은 파수대가 막아설 것이다.',
  startResources: { alloy: 560, ether: 240 },
  baseAlloyPerSecond: 9,
  baseEtherPerSecond: 2.2,
  map: {
    width: 2900,
    height: 1700,
    terrain: {
      contourSeed: 1754,
      biome: 'ash',
      blockers: [
        [{ x: 820, y: 640 }, { x: 980, y: 610 }, { x: 1010, y: 790 }, { x: 850, y: 820 }],
        [{ x: 820, y: 1010 }, { x: 990, y: 990 }, { x: 1000, y: 1150 }, { x: 840, y: 1180 }],
        [{ x: 1640, y: 780 }, { x: 1790, y: 750 }, { x: 1820, y: 930 }, { x: 1660, y: 960 }],
        [{ x: 2130, y: 260 }, { x: 2290, y: 240 }, { x: 2320, y: 440 }, { x: 2150, y: 460 }],
        [{ x: 2130, y: 1240 }, { x: 2300, y: 1250 }, { x: 2310, y: 1440 }, { x: 2140, y: 1450 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 270, y: 850 }, radius: 100, label: '하늘문 앞 진지', hp: 12000, turret: { damage: 70, cooldown: 0.8, range: 300 } },
      { id: 'mirrorN', kind: 'relic', relic: 'mirror', links: ['mirrorS', 'mirrorE'], pos: { x: 1420, y: 400 }, radius: 75, label: '북쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'mirrorS', kind: 'relic', relic: 'mirror', links: ['mirrorE'], pos: { x: 1420, y: 1300 }, radius: 75, label: '남쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_obelisk', count: 2 }, { unitId: 'en_shard', count: 7 }] },
      { id: 'mirrorE', kind: 'relic', relic: 'mirror', pos: { x: 2200, y: 850 }, radius: 75, label: '문 앞 거울탑', captureTime: 16,
        garrison: [{ unitId: 'en_colossus', count: 3 }, { unitId: 'en_spear', count: 4 }, { unitId: 'en_obelisk', count: 1 }] },
      { id: 'gate', kind: 'waypoint', pos: { x: 2640, y: 850 }, radius: 110, label: '하늘문' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 430 }, radius: 60, label: '진지 뒤 광맥', captureTime: 6, alloyPerSecond: 2.5 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1290 }, radius: 60, label: '진지 앞 에테르', captureTime: 6, etherPerSecond: 1.7 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1900, y: 1340 }, radius: 60, label: '문 아래 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1900, y: 380 }, radius: 60, label: '문 위 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 2840, y: 1100 }, radius: 55, direction: 'east', label: '하늘문 기단' },
      { id: 'spN', kind: 'spawn', pos: { x: 1750, y: 70 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1750, y: 1630 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'mirrorN', label: '북쪽 거울탑 차지하기' },
    { id: 'capS', type: 'capture', pointId: 'mirrorS', label: '남쪽 거울탑 차지하기' },
    { id: 'capE', type: 'capture', pointId: 'mirrorE', label: '문 앞 거울탑 차지하기' },
    { id: 'open', type: 'holdOut', duration: 200, pointId: 'mirrorE', label: '문이 열릴 때까지 문 앞에서 버티기' },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '하늘문 앞 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 320, ether: 150, label: '잠깬터 보급' },
    { id: 's2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 400, ether: 170, label: '유랑단이 끌고 온 자재' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 5 }, alloy: 460, ether: 190, label: '문 앞 결전 보급' },
  ],
  waves: [
    { id: 'k1', label: '깨어난 파편', trigger: { type: 'time', at: 60 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_shard', count: 12, spawnInterval: 0.35 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 'k2', label: '두드림에 끌린 허기 무리', trigger: { type: 'time', at: 140 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 1 }] },
    { id: 'k3', label: '북쪽 탑을 되찾는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 25 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 'k4', label: '진지로 오는 방벽 행렬', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 90 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.35 }] },
    { id: 'k5', label: '남쪽 탑을 되찾는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 30 }, spawnPointId: 'spS', targetPointId: 'mirrorS', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.35 }] },
    { id: 'k6', label: '문을 지키려는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 15 }, spawnPointId: 'spE', targetPointId: 'mirrorE', warningLead: 14,
      groups: [{ unitId: 'en_colossus', count: 3, spawnInterval: 1.6 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.7 }] },
    { id: 'k7', label: '빛에 끌린 허기 무리', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 65 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 14,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.2 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'k8', label: '남쪽으로 도는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 110 }, spawnPointId: 'spS', targetPointId: 'mirrorS', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_colossus', count: 3, spawnInterval: 1.6 }, { unitId: 'en_obelisk', count: 2, spawnInterval: 1.5 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.3 }] },
    { id: 'k9', label: '문틈으로 나온 손', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 155 }, spawnPointId: 'spE', targetPointId: 'mirrorE', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '하나', text: '들리세요? 둘, 쉬고, 둘. 아까보다 조금 느려졌어요. …지친 것처럼요.' },
    { id: 'r2', trigger: { type: 'time', at: 75 }, who: '룩', text: '파수대는 문을 지키라는 명령을 받은 기계입니다. 문을 열려는 쪽이 우리니, 이번에는 우리가 침입자군요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 4 }, who: '하나', text: '두 탑 사이에 빛길이 놓였어요! 저 위에서 싸우면 상처가 아물어요.', tone: 'good' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 3 }, who: '관제', text: '빛이 문으로 모입니다. 문이 열릴 때까지 200초. 탑을 빼앗기지 마십시오.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 160 }, who: '아귀', text: '…추워. …돌려줘.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 168 }, who: '하나', text: '방금 그 목소리… 배고프다고 하지 않았어요. 돌려 달라고 했어요. 뭘요?' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '하늘문입니다. 뿌리가 시든 지 열하루. 닫힌 문 안쪽에서 두드리는 소리가 납니다.' },
      { who: '하나', text: '선주의 방에서 옮겨 적은 무늬 있죠? 그 간격이랑 똑같아요. 둘, 쉬고, 둘.' },
      { who: '룩', text: '발굴판에는 이렇게 적혀 있었습니다. 「문 너머의 것이 부르면, 대답하지 마라.」' },
      { who: '이레 선장', text: '나는 이백 년 전에 문을 흔들고 도망쳤다. 이번에는 들어 보고 정하자.' },
      { who: '관제', text: '문은 짧게 엽니다. 들어갈 사람만 들어가고 곧바로 닫습니다. 거울탑부터 확보하십시오.' },
    ],
    outro: [
      { who: '관제', text: '문이 열렸습니다. 폭은 사람 열 명. 유지할 수 있는 시간은 잠깐입니다.' },
      { who: '벡스', text: '안쪽에 바닥이 있네요. 바닥만 있네요. 그 밑은… 별인데요?' },
      { who: '관제', text: '이상합니다. 소리의 위치를 세 번 쟀는데, 세 번 모두 문 너머가 아니라 문으로 나옵니다. 측정기를 점검하겠습니다.' },
      { who: '하나', text: '저도 갈래요. 제가 제일 먼저 들었으니까요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bKnFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 280, frontierData: 48 } },
    { id: 'bKnBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 250, frontierData: 42 } },
    { id: 'bKnKills', type: 'kills', count: 80, label: '적 80기 처치', reward: { commanderExp: 260, frontierData: 45 } },
  ],
  rewards: { commanderExp: 4100, frontierData: 640, firstClearBonus: { commanderExp: 2250, frontierData: 410 } },
};

export default mission;
