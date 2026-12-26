import type { MissionDef } from '../../engine/types';

/**
 * 8장 둘째 작전 (5.0): 북쪽 공사장. 연합이 하늘문 고리 앞 결정 평원에 「조사 기지」를 짓는다. 모르간 공병대가 공사를 돕는다.
 * 기초 기둥 셋을 박는 동안(점령) 문 근처가 아파 다시 사나워진 결정 군체가 공사장을 노린다. 셋을 다 박으면 골조가 서는 동안 버틴다.
 * 복선: 공사 도면에 「에테르 흡입관」이 있다(9장). 모르간이 고개를 갸웃한다.
 */
const mission: MissionDef = {
  id: 'northWorks',
  name: '북쪽 공사장',
  chapter: 8,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.75, damage: 0.45 },
  briefing:
    '연합이 하늘문 고리 앞에 조사 기지를 짓는다. 모르간 공병대와 함께 기초 기둥 셋을 박아라. 문 근처가 다시 아파진 결정 군체가 공사장을 노린다. 셋을 모두 박으면 골조가 서는 동안 공사장을 지켜라. 공사장이 무너지면 끝이다.',
  order: 26,
  recommendedLevel: 12,
  startResources: { alloy: 420, ether: 150 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 8181,
      biome: 'crystal',
      blockers: [
        [{ x: 1150, y: 560 }, { x: 1330, y: 540 }, { x: 1350, y: 860 }, { x: 1170, y: 880 }],
        [{ x: 1150, y: 1040 }, { x: 1330, y: 1020 }, { x: 1350, y: 1320 }, { x: 1170, y: 1340 }],
        [{ x: 2300, y: 820 }, { x: 2480, y: 800 }, { x: 2500, y: 1060 }, { x: 2320, y: 1080 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 300, y: 900 }, radius: 100, label: '조사 기지 공사장', hp: 6200, turret: { damage: 36, cooldown: 0.8, range: 260 } },
      { id: 'pile1', kind: 'relay', post: 'pillar', pos: { x: 900, y: 420 }, radius: 80, label: '북쪽 기초 기둥', captureTime: 14,
        garrison: [{ unitId: 'en_carapace', count: 2 }, { unitId: 'en_spitter', count: 3 }, { unitId: 'en_mite', count: 8 }] },
      { id: 'pile2', kind: 'relay', post: 'pillar', pos: { x: 900, y: 1380 }, radius: 80, label: '남쪽 기초 기둥', captureTime: 14,
        garrison: [{ unitId: 'en_carapace', count: 2 }, { unitId: 'en_wraith', count: 3 }, { unitId: 'en_mite', count: 8 }] },
      { id: 'pile3', kind: 'relay', post: 'pillar', pos: { x: 1800, y: 900 }, radius: 85, label: '고리 쪽 기초 기둥', captureTime: 18,
        garrison: [{ unitId: 'en_carapace', count: 3 }, { unitId: 'en_spitter', count: 4 }, { unitId: 'en_wraith', count: 2 }, { unitId: 'en_mite', count: 10 }] },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 2050, y: 300 }, radius: 75, label: '연합 궤도 레이더', captureTime: 12 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 300 }, radius: 60, label: '결정 틈 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1500 }, radius: 60, label: '공사장 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1600, y: 1500 }, radius: 60, label: '평원 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2650, y: 1450 }, radius: 60, label: '고리 그늘 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1000, y: 60 }, radius: 50, direction: 'north' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap1', type: 'capture', pointId: 'pile1', label: '북쪽 기초 기둥 박기' },
    { id: 'cap2', type: 'capture', pointId: 'pile2', label: '남쪽 기초 기둥 박기' },
    { id: 'cap3', type: 'capture', pointId: 'pile3', label: '고리 쪽 기초 기둥 박기' },
    { id: 'frame', type: 'holdOut', duration: 220, label: '골조가 서는 동안 공사장 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '조사 기지 공사장을 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 5 }, alloy: 320, ether: 100, label: '연합 자재 낙하' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 3 }, alloy: 400, ether: 140, label: '공병대 보급' },
  ],
  waves: [
    { id: 'n01', label: '평원을 건너오는 군체', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_mite', count: 12, spawnInterval: 0.3 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
    { id: 'n02', label: '기둥을 되찾으려는 갑각', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 15 }, spawnPointId: 'spN', targetPointId: 'pile1', warningLead: 15,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mite', count: 8, spawnInterval: 0.3 }] },
    { id: 'n03', label: '남쪽 날개', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 20 }, spawnPointId: 'spSE', targetPointId: 'pile2', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_wraith', count: 5, spawnInterval: 0.8 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
    { id: 'n04', label: '공사장 뒤 습격', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 75 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }] },
    { id: 'n05', label: '고리에서 쏟아지는 군체', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 10 }, spawnPointId: 'spE', targetPointId: 'pile3', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'en_carapace', count: 3, spawnInterval: 1.5 }, { unitId: 'en_spitter', count: 4, spawnInterval: 1 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }] },
    { id: 'n06', label: '양쪽 날개', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 70 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_wraith', count: 6, spawnInterval: 0.8 }, { unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }] },
    { id: 'n07', label: '마지막 무리', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 130 }, spawnPointId: 'spSE', targetPointId: 'pile3', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 3, spawnInterval: 1.5 }, { unitId: 'en_spitter', count: 3, spawnInterval: 1 }, { unitId: 'en_wraith', count: 3, spawnInterval: 0.8 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '모르간', text: '기둥 셋만 박으면 골조는 금방 섭니다. 연합 도면이 참 꼼꼼하네요. 너무 꼼꼼해서 좀 이상할 정도로.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 2 }, who: '셀린', text: '군체가 문 쪽을 보고 울어요. 봉인이 닫혔는데도 문 근처는 여전히 아픈가 봐요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 2 }, who: '모르간', text: '도면 셋째 장에 「흡입관」이라고 적힌 굵은 관이 있어요. 조사 기지에 이렇게 큰 관이 왜 필요하죠?', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 2 }, who: '오텔', text: '세 기둥 모두 확인했습니다. 골조를 올립니다. 그 사이 군체를 막아 주십시오. 필요하면 함대가 「정리」하겠습니다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 72 }, who: '하나', text: '함대가 궤도에서 표적을 잡고 있어요. 군체 둥지 쪽이에요… 정리한다는 게 그 뜻이었나요?', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '오텔', text: '조사 기지는 고리 바로 앞에 세웁니다. 제7방위대의 공병을 빌려 주셔서 고맙습니다.' },
      { who: '모르간', text: '빌려 준 게 아니라 제가 자원했죠. 이 땅에 또 무너지는 건물을 세우게 둘 순 없으니까요.' },
      { who: '셀린', text: '공사장 바로 옆이 군체 둥지예요. 시끄러우면 아이들이 놀라요. 조심해 주세요.' },
      { who: '관제', text: '기초 기둥 셋을 차례로 박습니다. 군체가 몰려오면 막되, 둥지는 건드리지 마십시오.' },
    ],
    outro: [
      { who: '모르간', text: '골조 완성. 튼튼해요. 제가 지은 것 중에 제일 튼튼해요. …그런데 기초가 문 쪽으로 너무 깊이 들어갔어요.' },
      { who: '오텔', text: '훌륭합니다. 함대는 이제 고리 둘레의 위험 요소를 정리합니다. 군체 둥지를 포함해서.' },
      { who: '셀린', text: '안 돼요. 그 아이들은 위험 요소가 아니에요!' },
      { who: '관제', text: '8장 둘째 작전 완료. 연합 함대가 군체 둥지 쪽으로 포격 좌표를 잡고 있습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bNwFast', type: 'finishWithin', seconds: 1020, label: '17분 안에 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bNwHold', type: 'holdPoints', pointIds: ['pile1', 'pile2', 'pile3'], label: '기초 기둥 셋을 동시에 아군이 쥐기', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bNwKills', type: 'kills', count: 80, label: '적 80기 처치', reward: { commanderExp: 170, frontierData: 28 } },
  ],
  rewards: {
    commanderExp: 2200,
    frontierData: 330,
    firstClearBonus: { commanderExp: 1000, frontierData: 180 },
  },
};

export default mission;
