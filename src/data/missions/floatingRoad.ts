import type { MissionDef } from '../../engine/types';

/**
 * 17장 둘째 작전 (5.45): 허공의 돌길. 하늘문 안쪽 회랑. 끊긴 곳 둘을 다리로 잇고 건너간다.
 * 첫 다리 장치는 이쪽에 있고, 둘째 장치는 건너편에 있다. 다리가 끊겨도 돌길 끝의 좁은 길로 멀리 돌아갈 수 있다.
 * 빛바람이 회랑을 훑는다(동쪽에서). 이야기 기준: docs/story/phase4-ch17-20.md
 */
const mission: MissionDef = {
  id: 'floatingRoad',
  name: '허공의 돌길',
  chapter: 17,
  order: 55,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '하늘문 안쪽은 별 사이에 뜬 돌길이다. 길은 두 군데가 끊겨 있다. 다리 장치 둘을 차지해 길을 잇고, 건너편 회랑 등불까지 나아가라. 다리가 없어도 돌길 끝의 좁은 길로 돌아갈 수 있지만 멀다. 이따금 빛바람이 회랑을 훑는다. 바위 뒤 푸른 그늘로 피하라.',
  startResources: { alloy: 580, ether: 250 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 1.3,
  map: {
    width: 3200,
    height: 1500,
    terrain: {
      contourSeed: 1755,
      biome: 'corridor',
      blockers: [
        [{ x: 560, y: 560 }, { x: 700, y: 540 }, { x: 720, y: 680 }, { x: 580, y: 700 }],
        [{ x: 560, y: 1080 }, { x: 710, y: 1070 }, { x: 700, y: 1210 }, { x: 570, y: 1220 }],
        [{ x: 1330, y: 380 }, { x: 1480, y: 360 }, { x: 1500, y: 520 }, { x: 1350, y: 540 }],
        [{ x: 1440, y: 960 }, { x: 1600, y: 940 }, { x: 1610, y: 1100 }, { x: 1450, y: 1110 }],
        [{ x: 2420, y: 420 }, { x: 2570, y: 400 }, { x: 2590, y: 560 }, { x: 2440, y: 580 }],
        [{ x: 2420, y: 950 }, { x: 2580, y: 940 }, { x: 2570, y: 1100 }, { x: 2430, y: 1100 }],
      ],
      // 첫 골은 북쪽 끝까지, 둘째 골은 남쪽 끝까지 끊겨 있다 (반대쪽 끝에 좁은 길이 남는다)
      chasms: [
        [{ x: 940, y: -120 }, { x: 1150, y: -120 }, { x: 1110, y: 160 }, { x: 1160, y: 380 }, { x: 1120, y: 660 }, { x: 960, y: 660 }, { x: 920, y: 420 }, { x: 975, y: 200 }],
        [{ x: 960, y: 840 }, { x: 1120, y: 840 }, { x: 1150, y: 990 }, { x: 1095, y: 1160 }, { x: 1040, y: 1240 }, { x: 960, y: 1180 }, { x: 925, y: 1010 }],
        [{ x: 1990, y: 260 }, { x: 2070, y: 310 }, { x: 2130, y: 470 }, { x: 2100, y: 660 }, { x: 1940, y: 660 }, { x: 1900, y: 480 }, { x: 1950, y: 330 }],
        [{ x: 1940, y: 840 }, { x: 2100, y: 840 }, { x: 2140, y: 1060 }, { x: 2080, y: 1300 }, { x: 2130, y: 1620 }, { x: 1920, y: 1620 }, { x: 1950, y: 1320 }, { x: 1895, y: 1080 }],
      ],
      gates: [
        { id: 'bridgeW', kind: 'bridge', pointId: 'ctlW', a: { x: 950, y: 750 }, b: { x: 1130, y: 750 }, width: 170 },
        { id: 'bridgeE', kind: 'bridge', pointId: 'ctlE', a: { x: 1930, y: 750 }, b: { x: 2110, y: 750 }, width: 170 },
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 750 }, radius: 95, label: '문 안쪽 진지', hp: 12000, turret: { damage: 92, cooldown: 0.8, range: 300 } },
      { id: 'ctlW', kind: 'relic', relic: 'bridgeControl', pos: { x: 790, y: 860 }, radius: 65, label: '첫째 다리 장치', captureTime: 10,
        garrison: [{ unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'ctlE', kind: 'relic', relic: 'bridgeControl', pos: { x: 2280, y: 750 }, radius: 65, label: '둘째 다리 장치', captureTime: 12,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_voice', count: 1 }] },
      { id: 'lamp', kind: 'relay', post: 'lantern', pos: { x: 2830, y: 750 }, radius: 95, label: '회랑 등불', captureTime: 16,
        garrison: [{ unitId: 'en_grasp', count: 2 }, { unitId: 'en_voice', count: 3 }, { unitId: 'en_colossus', count: 2 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 440, y: 390 }, radius: 60, label: '문 안쪽 광맥', captureTime: 6, alloyPerSecond: 2.5 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 440, y: 1140 }, radius: 60, label: '고인 빛', captureTime: 6, etherPerSecond: 1.7 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1660, y: 420 }, radius: 60, label: '돌섬 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1300, y: 1210 }, radius: 60, label: '홈에 남은 빛', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3130, y: 750 }, radius: 55, direction: 'east', label: '회랑 안쪽' },
      { id: 'spN', kind: 'spawn', pos: { x: 1620, y: 90 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 2600, y: 1420 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  winds: [{ from: 'east', at: 100, every: 130, warn: 10 }],
  objectives: [
    { id: 'capW', type: 'capture', pointId: 'ctlW', label: '첫째 다리 장치 차지하기' },
    { id: 'capE', type: 'capture', pointId: 'ctlE', label: '둘째 다리 장치 차지하기' },
    { id: 'capLamp', type: 'capture', pointId: 'lamp', label: '회랑 등불 켜기' },
    { id: 'hold', type: 'holdOut', duration: 150, pointId: 'lamp', label: '하나가 바닥 홈을 살피는 동안 등불 지키기' },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '문 안쪽 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 320, ether: 150, label: '문틈으로 넘긴 보급' },
    { id: 's2', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 5 }, alloy: 420, ether: 180, label: '다리를 건너온 보급' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'capLamp', delay: 5 }, alloy: 460, ether: 190, label: '등불 앞 보급' },
  ],
  waves: [
    { id: 'f1', label: '회랑 순찰', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'ctlW', warningLead: 16,
      groups: [{ unitId: 'en_shard', count: 10, spawnInterval: 0.35 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 'f2', label: '첫째 다리를 노리는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capW', delay: 30 }, spawnPointId: 'spN', targetPointId: 'ctlW', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 'f3', label: '문으로 기어 오는 손', trigger: { type: 'afterObjective', objectiveId: 'capW', delay: 110 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'f4', label: '둘째 다리를 노리는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 25 }, spawnPointId: 'spS', targetPointId: 'ctlE', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 2, spawnInterval: 1.5 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.35 }] },
    { id: 'f5', label: '뒤를 끊는 무리', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 80 }, spawnPointId: 'spN', targetPointId: 'ctlW', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.3 }] },
    { id: 'f6', label: '등불을 끄려는 손', trigger: { type: 'afterObjective', objectiveId: 'capLamp', delay: 15 }, spawnPointId: 'spE', targetPointId: 'lamp', warningLead: 14,
      groups: [{ unitId: 'en_grasp', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 3, spawnInterval: 0.8 }] },
    { id: 'f7', label: '등불을 끄려는 파수대', trigger: { type: 'afterObjective', objectiveId: 'capLamp', delay: 60 }, spawnPointId: 'spS', targetPointId: 'lamp', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 3, spawnInterval: 1.6 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.7 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '벡스', text: '아래 보지 마십시오. 봤습니다. 후회합니다.' },
    { id: 'r2', trigger: { type: 'time', at: 80 }, who: '하나', text: '저쪽에서 빛바람이 불어와요. 바위 뒤에 푸른 그늘이 보이면 그리로 들어가세요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capW', delay: 5 }, who: '모르간', text: '다리가 이어졌어요. 장치를 빼앗기면 다시 끊겨요. 몇 명은 남겨 두고 가요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 40 }, who: '모르간', text: '바닥에 홈이 나 있어요. 물길인가 했는데, 안쪽이 반들반들하게 그을렸어요. 여기로 흐른 건 물이 아니에요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capLamp', delay: 30 }, who: '하나', text: '홈이 전부 한쪽을 보고 있어요. 바깥에서 문 쪽으로요. 뭔가를 여기로 끌어온 자리 같아요.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capLamp', delay: 90 }, who: '아귀', text: '…내 거야. …돌려줘.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '선발대, 문을 통과했습니다. 문은 뒤에서 닫혔습니다. 정해진 시각에 다시 엽니다.' },
      { who: '하나', text: '소리가 더 커졌어요. 그런데 앞에서 나는 게 아니에요. 바닥에서도, 벽에서도 나요.' },
      { who: '이레', text: '이런 길을 지나 온 이들이 있었단 말이오? 배도 없이.' },
      { who: '룩', text: '표지판 하나 없는 길치고는 곧게 나 있군요. 가 봅시다.' },
    ],
    outro: [
      { who: '관제', text: '회랑 등불 점등. 앞쪽 길이 보입니다.' },
      { who: '모르간', text: '홈을 따라 재 봤어요. 굵은 것만 열두 줄기예요. 전부 바싹 말랐고요.' },
      { who: '하나', text: '빛을 받던 길일까요. 그럼 그 빛은 어디 있던 거였을까요.' },
      { who: '룩', text: '질문이 늘어나는 길이군요. 앞에 누가 서 있습니다. 아주 큽니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFlFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 285, frontierData: 49 } },
    { id: 'bFlBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 255, frontierData: 43 } },
    { id: 'bFlKills', type: 'kills', count: 62, label: '적 62기 처치', reward: { commanderExp: 265, frontierData: 46 } },
  ],
  rewards: { commanderExp: 4200, frontierData: 660, firstClearBonus: { commanderExp: 2300, frontierData: 420 } },
};

export default mission;
