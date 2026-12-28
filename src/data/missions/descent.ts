import type { MissionDef } from '../../engine/types';

/**
 * 14장 첫 작전: 내려가는 길. 오드라를 따라 심층족의 굴로 내려간다.
 * 굴은 바위 벽 셋으로 네 구역에 나뉜다. 구역마다 굴 문 하나를 쥐면 다음 구역으로 가는 땅속 길이 열린다(땅속 길 여러 쌍, 차례로 점령).
 * 걸어서도 벽 끝을 돌아갈 수 있지만 길이 길고, 돌아가는 길목마다 뿌리가 번져 있다.
 * 미친 무리는 먹힌 굴(적 땅속 길)로 뒤쪽을 친다. 마지막 굴 문 너머가 오드라의 둥지다.
 */
const mission: MissionDef = {
  id: 'descent',
  name: '내려가는 길',
  chapter: 14,
  enemyBoost: { hp: 0.15, damage: 0.08 },
  briefing:
    '오드라를 따라 심층족의 굴로 내려간다. 굴은 바위 벽 셋으로 막혀 네 구역으로 나뉜다. 구역마다 굴 문을 하나씩 쥐며 내려가라. 마지막 굴 문을 쥐면 오드라의 둥지로 가는 길이 열린다.',
  notes: [
    '굴 문을 쥐면 다음 구역으로 가는 땅속 길이 열린다. 누런 고리로 병력을 보내라.',
    '벽 끝을 걸어서 돌아갈 수도 있지만 멀고, 그 길목마다 뿌리가 번져 있다.',
    '미친 무리는 먹힌 굴을 타고 뒤쪽에서도 솟는다.',
  ],
  order: 45,
  recommendedLevel: 18,
  startResources: { alloy: 510, ether: 195 },
  baseAlloyPerSecond: 7,
  tunnels: [
    { id: 't1', a: { x: 880, y: 600 }, b: { x: 1260, y: 600 }, radius: 110, travel: 3, openAfter: 'c1', label: '첫째 굴' },
    { id: 't2', a: { x: 1760, y: 1360 }, b: { x: 2140, y: 1360 }, radius: 110, travel: 3, openAfter: 'c2', label: '둘째 굴' },
    { id: 't3', a: { x: 2480, y: 520 }, b: { x: 2860, y: 520 }, radius: 110, travel: 3, openAfter: 'c3', label: '셋째 굴' },
    // 미친 무리의 먹힌 굴: 맨 아래 구역에서 위쪽 구역 뒤편으로
    { id: 'teLow', a: { x: 3080, y: 1650 }, b: { x: 560, y: 1480 }, radius: 90, travel: 4, side: 'enemy', label: '먹힌 굴' },
    { id: 'teHigh', a: { x: 3080, y: 120 }, b: { x: 1500, y: 260 }, radius: 90, travel: 4, side: 'enemy', label: '먹힌 굴' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1414,
      biome: 'shadow',
      blockers: [
        // 첫째 벽 (아래 끝만 트임)
        [{ x: 1000, y: 0 }, { x: 1120, y: 0 }, { x: 1130, y: 760 }, { x: 1010, y: 770 }],
        [{ x: 1010, y: 760 }, { x: 1130, y: 750 }, { x: 1120, y: 1480 }, { x: 1000, y: 1480 }],
        // 둘째 벽 (위 끝만 트임)
        [{ x: 1880, y: 320 }, { x: 2000, y: 320 }, { x: 2010, y: 1060 }, { x: 1890, y: 1070 }],
        [{ x: 1890, y: 1060 }, { x: 2010, y: 1050 }, { x: 2000, y: 1800 }, { x: 1880, y: 1800 }],
        // 셋째 벽 (아래 끝만 트임)
        [{ x: 2600, y: 0 }, { x: 2720, y: 0 }, { x: 2730, y: 760 }, { x: 2610, y: 770 }],
        [{ x: 2610, y: 760 }, { x: 2730, y: 750 }, { x: 2720, y: 1480 }, { x: 2600, y: 1480 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '굴 어귀 진지', hp: 7800, turret: { damage: 52, cooldown: 0.8, range: 280 } },
      { id: 'g1', kind: 'relay', post: 'tunnel', pos: { x: 780, y: 600 }, radius: 85, label: '첫째 굴 문', captureTime: 12,
        garrison: [{ unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_worm', count: 6 }] },
      { id: 'g2', kind: 'relay', post: 'tunnel', pos: { x: 1680, y: 1250 }, radius: 85, label: '둘째 굴 문', captureTime: 14,
        garrison: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_spitter', count: 3 }] },
      { id: 'g3', kind: 'relay', post: 'tunnel', pos: { x: 2400, y: 420 }, radius: 85, label: '셋째 굴 문', captureTime: 14,
        garrison: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_thrower', count: 3 }] },
      { id: 'g4', kind: 'relay', post: 'tunnel', pos: { x: 2950, y: 1150 }, radius: 95, label: '오드라의 굴 문', captureTime: 20,
        garrison: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4 }, { unitId: 'cd_inker', count: 3 }] },
      // 뿌리 마디: 구역마다 하나, 벽 끝을 돌아가는 길목에도
      { id: 'root1', kind: 'waypoint', pos: { x: 1480, y: 850 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'root2', kind: 'waypoint', pos: { x: 2300, y: 1050 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'root3', kind: 'waypoint', pos: { x: 3070, y: 760 }, radius: 30, garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_tentacle', count: 1 }] },
      { id: 'rootGap1', kind: 'waypoint', pos: { x: 1060, y: 1640 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'rootGap2', kind: 'waypoint', pos: { x: 1940, y: 160 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'rootGap3', kind: 'waypoint', pos: { x: 2660, y: 1640 }, radius: 20, garrison: [{ unitId: 'cd_rootNode', count: 1 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 360 }, radius: 60, label: '굴 어귀 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1250 }, radius: 60, label: '물방울 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloy2', kind: 'alloyNode', pos: { x: 1500, y: 1500 }, radius: 60, label: '둘째 구역 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'ether3', kind: 'etherNode', pos: { x: 2300, y: 1450 }, radius: 60, label: '셋째 구역 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 1400 }, radius: 60, direction: 'east', label: '굴 맨 아래' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3100, y: 300 }, radius: 50, direction: 'northEast' },
      { id: 'spZ2', kind: 'spawn', pos: { x: 1500, y: 60 }, radius: 50, direction: 'north', label: '둘째 구역 천장 틈' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'c1', type: 'capture', pointId: 'g1', label: '첫째 굴 문 쥐기' },
    { id: 'c2', type: 'capture', pointId: 'g2', label: '둘째 굴 문 쥐기' },
    { id: 'c3', type: 'capture', pointId: 'g3', label: '셋째 굴 문 쥐기' },
    { id: 'c4', type: 'capture', pointId: 'g4', label: '오드라의 굴 문 쥐기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '굴 어귀 진지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'c1', delay: 3 }, alloy: 320, ether: 110, label: '마을 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'c2', delay: 3 }, alloy: 400, ether: 150, label: '굴 속 광석 더미' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'c3', delay: 3 }, alloy: 440, ether: 160, label: '오드라의 일꾼들이 모아 둔 광석' },
  ],
  waves: [
    { id: 'd01', label: '굴벌레 떼', trigger: { type: 'time', at: 40 }, spawnPointId: 'spZ2', targetPointId: 'g1', warningLead: 15,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'd02', label: '먹힌 굴의 기습', trigger: { type: 'afterObjective', objectiveId: 'c1', delay: 25 }, tunnelId: 'teLow', spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 1 }] },
    { id: 'd03', label: '둘째 구역 천장의 무리', trigger: { type: 'afterObjective', objectiveId: 'c1', delay: 60 }, spawnPointId: 'spZ2', targetPointId: 'g2', warningLead: 16,
      groups: [{ unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }] },
    { id: 'd04', label: '굴 문을 되찾으려는 무리', trigger: { type: 'afterObjective', objectiveId: 'c2', delay: 20 }, tunnelId: 'teHigh', spawnPointId: 'spNE', targetPointId: 'g2', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'd05', label: '진지 뒤의 기습', trigger: { type: 'afterObjective', objectiveId: 'c2', delay: 55 }, tunnelId: 'teLow', spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_worm', count: 5, spawnInterval: 0.3 }] },
    { id: 'd06', label: '셋째 구역 수비대', trigger: { type: 'afterObjective', objectiveId: 'c2', delay: 80 }, spawnPointId: 'spNE', targetPointId: 'g3', warningLead: 16,
      groups: [{ unitId: 'cd_trapper', count: 2, spawnInterval: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 'd07', label: '굴 맨 아래의 무리', trigger: { type: 'afterObjective', objectiveId: 'c3', delay: 20 }, spawnPointId: 'spE', targetPointId: 'g3', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_bog', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'd08', label: '진지 뒤의 마지막 기습', trigger: { type: 'afterObjective', objectiveId: 'c3', delay: 50 }, tunnelId: 'teLow', spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_tendril', count: 5, spawnInterval: 0.3 }] },
    { id: 'd09', label: '둥지 문 앞 무리', trigger: { type: 'afterObjective', objectiveId: 'c3', delay: 90 }, spawnPointId: 'spE', targetPointId: 'g4', warningLead: 16,
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '굴 지도를 받았습니다. 바위 벽 셋, 굴 문 넷. 문 하나를 쥘 때마다 다음 구역 땅속 길이 열립니다.' },
    { id: 'r2', trigger: { type: 'time', at: 18 }, who: '벡스', text: '천장이 머리에 닿겠어요. 굴이 이렇게 좁으면 탱크는 어떻게 넣으라는 거예요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'c1', delay: 2 }, who: '오드라', text: '첫째 문. 열렸다. 아래로.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'c1', delay: 40 }, who: '로건', text: '벽 끝을 걸어서 돌면 뿌리밭을 지나야 한다. 다친 애들 생각하면 굴로 가는 게 나아.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'c2', delay: 2 }, who: '관제', text: '둘째 굴 문 확보. 진지 뒤편에서 땅이 울립니다. 먹힌 굴로 무리가 돌아옵니다.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'c2', delay: 45 }, who: '벡스', text: '들어갔다 나왔다, 또 들어갔다. 다음엔 굴 말고 계단 좀 놔 달라고 하세요.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'c3', delay: 2 }, who: '셀린', text: '벽마다 긁힌 자국이 있어요. 아이들이 도망치면서 낸 자국이에요. 다 아래쪽, 둥지 쪽으로요.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'c3', delay: 60 }, who: '오드라', text: '둥지. 가깝다. 아이들. …아직. 있다.' },
  ],
  dialogue: {
    intro: [
      { who: '오드라', text: '내려와라. 우리 굴. 깊다.' },
      { who: '관제', text: '굴 지도는 오드라가 땅울림으로 그려 줬습니다. 길이 꽤 꼬여 있습니다.' },
      { who: '모르간', text: '벽이 다 살아 있는 돌이에요. 오드라네가 몇백 년을 파서 만든 길이겠죠.' },
      { who: '벡스', text: '땅 밑으로 들어가는 건 싫은데요. 하늘이 안 보이면 숨이 막혀요.' },
    ],
    outro: [
      { who: '관제', text: '오드라의 굴 문 확보. 굴 맨 아래, 둥지로 가는 길이 열렸습니다.' },
      { who: '셀린', text: '둥지에서 소리가 나요. 작고 가는 소리. 알 속 아이들이 우는 소리예요.' },
      { who: '오드라', text: '마지막 둥지. 먹히지 않은. 지켜라. …부탁한다.' },
      { who: '우르샤', text: '…더… 아래…' },
      { who: '관제', text: '방금 그 목소리는 오드라가 아닙니다. 훨씬 더 깊은 곳에서 왔습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bDsFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 250, frontierData: 40 } },
    { id: 'bDsHold', type: 'holdPoints', pointIds: ['g1', 'g2', 'g3', 'g4'], label: '굴 문 넷을 동시에 쥐기', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bDsKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 240, frontierData: 38 } },
  ],
  rewards: {
    commanderExp: 3150,
    frontierData: 510,
    firstClearBonus: { commanderExp: 1750, frontierData: 315 },
  },
};

export default mission;
