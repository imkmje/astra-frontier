import type { MissionDef } from '../../engine/types';

/**
 * 7장 둘째 작전 (4.61): 봉인 도관. 요람호 반응로에서 하늘문까지 땅속으로 이어진 옛 도관의 중계소 셋을 차례로 다시 켠다.
 * 중계소를 하나 켤 때마다 봉인에 힘이 흐르며 문틈이 움찔하고, 그 반동으로 "아귀의 손"이 근처 땅을 뚫고 나온다.
 * 셋을 다 켜면 힘이 문까지 닿는 동안 버틴다. 중계소는 서→동으로 멀어지므로 앞으로 나아갈수록 기지와 멀어진다.
 */
const mission: MissionDef = {
  id: 'sealConduit',
  name: '봉인 도관',
  chapter: 7,
  enemyBoost: { hp: 0.52, damage: 0.3 },
  briefing:
    '이백 년 전 이레 선장이 반응로의 힘을 하늘문 봉인으로 흘려 보낸 옛 도관이 땅속에 있다. 도관 중계소 셋을 차례로 다시 켜라. 켤 때마다 문틈이 흔들려 아귀의 손이 땅을 뚫고 나온다. 셋을 모두 켜면 힘이 문까지 닿는 동안 기지와 중계소를 지켜라.',
  order: 23,
  /** (4.83) 손이 흡혈로 버텨 공세가 겹치면 기지가 순식간에 무너졌다. 표적 지휘관에서는 공세를 35초씩 떨어뜨린다 */
  markedWaveGap: 50,
  recommendedLevel: 10,
  startResources: { alloy: 400, ether: 150 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 7171,
      biome: 'canyon',
      blockers: [
        [{ x: 1000, y: 600 }, { x: 1180, y: 580 }, { x: 1200, y: 900 }, { x: 1020, y: 920 }],
        [{ x: 1900, y: 1000 }, { x: 2080, y: 980 }, { x: 2100, y: 1320 }, { x: 1920, y: 1340 }],
        [{ x: 2500, y: 250 }, { x: 2660, y: 230 }, { x: 2680, y: 560 }, { x: 2520, y: 580 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '요람호 반응로 기지', hp: 6000, turret: { damage: 36, cooldown: 0.8, range: 260 } },
      { id: 'relay1', kind: 'relay', post: 'conduit', pos: { x: 1000, y: 1250 }, radius: 85, label: '첫째 도관 중계소', captureTime: 14,
        garrison: [{ unitId: 'en_maw', count: 2 }, { unitId: 'en_siphon', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'relay2', kind: 'relay', post: 'conduit', pos: { x: 1800, y: 600 }, radius: 85, label: '둘째 도관 중계소', captureTime: 16,
        garrison: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 2 }, { unitId: 'en_voice', count: 2 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'relay3', kind: 'relay', post: 'conduit', pos: { x: 2650, y: 1150 }, radius: 90, label: '셋째 도관 중계소', captureTime: 18,
        garrison: [{ unitId: 'en_grasp', count: 2 }, { unitId: 'en_brood', count: 1 }, { unitId: 'en_voice', count: 2 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '도관 입구 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1400 }, radius: 60, label: '반응로 냉각 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1500, y: 1500 }, radius: 60, label: '갈라진 협곡 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2300, y: 300 }, radius: 60, label: '문빛 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spN', kind: 'spawn', pos: { x: 1500, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 2300, y: 1740 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 500, y: 1740 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap1', type: 'capture', pointId: 'relay1', label: '첫째 도관 중계소 켜기' },
    { id: 'cap2', type: 'capture', pointId: 'relay2', label: '둘째 도관 중계소 켜기' },
    { id: 'cap3', type: 'capture', pointId: 'relay3', label: '셋째 도관 중계소 켜기' },
    { id: 'flow', type: 'holdOut', duration: 200, label: '힘이 하늘문까지 닿는 동안 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '요람호 반응로 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 5 }, alloy: 280, ether: 80, label: '1차 보급선' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 5 }, alloy: 340, ether: 110, label: '2차 보급선' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 3 }, alloy: 400, ether: 140, label: '3차 보급선' },
  ],
  waves: [
    { id: 'c01', label: '도관을 따라온 무리', trigger: { type: 'time', at: 50 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'c02', label: '첫 반동 — 아귀의 손', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 8 }, spawnPointId: 'spSW', targetPointId: 'relay1', warningLead: 12,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'c03', label: '북쪽 목소리', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 110 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }] },
    { id: 'c04', label: '둘째 반동 — 손 둘', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 8 }, spawnPointId: 'spN', targetPointId: 'relay2', warningLead: 12,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }] },
    { id: 'c05', label: '기지 뒤 습격', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 70 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'c06', label: '셋째 반동 — 땅이 갈라진다', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 6 }, spawnPointId: 'spS', targetPointId: 'relay3', warningLead: 12,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_brood', count: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'c07', label: '문에서 쏟아지는 무리', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 50 }, spawnPointId: 'spE', targetPointId: 'relay3', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 3, spawnInterval: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'c08', label: '도관을 끊으려는 손', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 100 }, spawnPointId: 'spN', targetPointId: 'relay2', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }] },
    { id: 'c09', label: '마지막 반동', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 150 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '이레', text: '도관은 서쪽에서 동쪽으로 셋이오. 하나 켤 때마다 문이 움찔할 거요. 그 반동으로 무엇이 올라오든 놀라지 마시오.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'cap1', delay: 2 }, who: '하나', text: '첫째 중계소 켜졌어요! 봉인 수치가 올라… 잠깐, 땅 밑에서 뭔가 움직여요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap2', delay: 2 }, who: '관제', text: '둘째 중계소 가동. 반동이 커지고 있습니다. 손이 둘입니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 2 }, who: '이레', text: '셋째요! 이제 힘이 문까지 흐를 거요. 다 닿을 때까지만, 다 닿을 때까지만 버티시오.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cap3', delay: 52 }, who: '벡스', text: '동쪽에서 무리가 쏟아집니다! 문이 마지막으로 발버둥치는 거예요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '이레', text: '도관을 처음 묻은 것도 나요. 이백 년 만에 다시 켜게 될 줄은 몰랐지만.' },
      { who: '관제', text: '반응로는 다시 켰습니다. 요람은 아직 잠들어 있지만, 힘은 우리가 직접 보내면 됩니다.' },
      { who: '룩', text: '그러니까 이번엔 문을 닫는 데 쓰는 전기를 우리가 손으로 이어 붙인다는 거군요.' },
      { who: '하나', text: '중계소를 켤 때마다 봉인이 세지지만, 그 반동이 문 너머에도 전해질 거예요. 저쪽도 가만있지 않을 거예요.' },
    ],
    outro: [
      { who: '하나', text: '힘이 문에 닿았어요! 봉인 수치가 5장 때보다 높아요!' },
      { who: '이레', text: '…그런데 문 너머가 조용하지 않소. 저것은 이제 손이 아니라 몸을 밀어 넣으려 할 거요.' },
      { who: '관제', text: '하늘문 앞에서 무언가가 빠져나오고 있습니다. 거대한… 입입니다.' },
      { who: '관제', text: '7장 둘째 작전 완료. 마지막 결전을 준비하십시오. 모든 세력에 출격을 요청합니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bScFast', type: 'finishWithin', seconds: 1080, label: '18분 안에 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bScHold', type: 'holdPoints', pointIds: ['relay1', 'relay2', 'relay3'], label: '중계소 셋을 동시에 아군이 쥐기', reward: { commanderExp: 160, frontierData: 26 } },
    { id: 'bScKills', type: 'kills', count: 68, label: '적 68기 처치', reward: { commanderExp: 170, frontierData: 28 } },
  ],
  rewards: {
    commanderExp: 2000,
    frontierData: 300,
    firstClearBonus: { commanderExp: 1000, frontierData: 180 },
  },
};

export default mission;
