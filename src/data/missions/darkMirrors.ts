import type { MissionDef } from '../../engine/types';

/**
 * 18장 첫 작전 (5.46): 불 꺼진 거울 도시. 태양족의 고향. 거울탑 넷을 차례로 이어 회랑의 별빛을 도시 안으로 끌어온다.
 * 켠 탑마다 화면이 밝아지고 적이 받는 피해가 는다(daylight). 순서가 곧 전략이다: 이어진 탑끼리만 빛길이 놓인다.
 * 이야기 기준: docs/story/phase4-ch17-20.md (누가 빛을 가져갔는지 말하지 않는다)
 */
const mission: MissionDef = {
  id: 'darkMirrors',
  name: '불 꺼진 거울 도시',
  chapter: 18,
  order: 57,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  daylight: 0.06,
  briefing:
    '회랑 끝에 태양족의 고향이 있다. 지붕은 모두 거울인데 비출 해가 없다. 어둠 속에서 주인 없는 갑옷들이 아직도 순찰을 돈다. 거울탑 넷을 차례로 이어 회랑의 별빛을 도시 한가운데까지 끌어와라.',
  notes: [
    '탑을 하나 켤 때마다 도시가 밝아지고 적이 약해진다.',
    '마지막 탑을 켠 뒤에는 빛이 자리 잡을 때까지 지켜야 한다.',
  ],
  startResources: { alloy: 620, ether: 280 },
  baseAlloyPerSecond: 10.5,
  baseEtherPerSecond: 1.2,
  map: {
    width: 3000,
    height: 1700,
    terrain: {
      contourSeed: 1857,
      biome: 'suncity',
      blockers: [
        [{ x: 640, y: 620 }, { x: 900, y: 620 }, { x: 900, y: 780 }, { x: 640, y: 780 }],
        [{ x: 640, y: 960 }, { x: 830, y: 960 }, { x: 830, y: 1140 }, { x: 640, y: 1140 }],
        [{ x: 1130, y: 760 }, { x: 1330, y: 760 }, { x: 1330, y: 960 }, { x: 1130, y: 960 }],
        [{ x: 1570, y: 200 }, { x: 1760, y: 200 }, { x: 1760, y: 420 }, { x: 1570, y: 420 }],
        [{ x: 1580, y: 900 }, { x: 1790, y: 900 }, { x: 1790, y: 1080 }, { x: 1580, y: 1080 }],
        [{ x: 2010, y: 640 }, { x: 2200, y: 640 }, { x: 2200, y: 840 }, { x: 2010, y: 840 }],
        [{ x: 2060, y: 1290 }, { x: 2280, y: 1290 }, { x: 2280, y: 1460 }, { x: 2060, y: 1460 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 270, y: 860 }, radius: 100, label: '도시 어귀 진지', hp: 13000, turret: { damage: 74, cooldown: 0.8, range: 300 } },
      { id: 'mirrorA', kind: 'relic', relic: 'mirror', links: ['mirrorB'], pos: { x: 1000, y: 450 }, radius: 75, label: '어귀 거울탑', captureTime: 12,
        garrison: [{ unitId: 'en_hollowGuard', count: 3 }, { unitId: 'en_hollowArcher', count: 3 }] },
      { id: 'mirrorB', kind: 'relic', relic: 'mirror', links: ['mirrorC'], pos: { x: 1400, y: 1250 }, radius: 75, label: '시장 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_hollowGuard', count: 3 }, { unitId: 'en_hollowArcher', count: 3 }, { unitId: 'en_hollowRider', count: 1 }] },
      { id: 'mirrorC', kind: 'relic', relic: 'mirror', links: ['mirrorD'], pos: { x: 1880, y: 520 }, radius: 75, label: '종루 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_hollowGuard', count: 4 }, { unitId: 'en_hollowArcher', count: 4 }, { unitId: 'en_siphon', count: 2 }] },
      { id: 'mirrorD', kind: 'relic', relic: 'mirror', pos: { x: 2450, y: 1000 }, radius: 75, label: '광장 거울탑', captureTime: 16,
        garrison: [{ unitId: 'en_hollowGuard', count: 5 }, { unitId: 'en_hollowArcher', count: 4 }, { unitId: 'en_hollowRider', count: 2 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 400 }, radius: 60, label: '무너진 대장간', captureTime: 6, alloyPerSecond: 2.6 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1330 }, radius: 60, label: '마른 분수', captureTime: 6, etherPerSecond: 1.8 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1860, y: 1330 }, radius: 60, label: '거울 공방', captureTime: 9, alloyPerSecond: 3.1 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2320, y: 420 }, radius: 60, label: '빛 저장고', captureTime: 10, etherPerSecond: 2.2 },
      { id: 'spE', kind: 'spawn', pos: { x: 2920, y: 1000 }, radius: 55, direction: 'east', label: '제단 가는 길' },
      { id: 'spN', kind: 'spawn', pos: { x: 1450, y: 70 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1700, y: 1630 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capA', type: 'capture', pointId: 'mirrorA', label: '어귀 거울탑 켜기' },
    { id: 'capB', type: 'capture', pointId: 'mirrorB', label: '시장 거울탑 켜기' },
    { id: 'capC', type: 'capture', pointId: 'mirrorC', label: '종루 거울탑 켜기' },
    { id: 'capD', type: 'capture', pointId: 'mirrorD', label: '광장 거울탑 켜기' },
    { id: 'settle', type: 'holdOut', duration: 140, pointId: 'mirrorD', label: '빛이 자리 잡을 때까지 광장 지키기' },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '도시 어귀 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 340, ether: 160, label: '회랑을 건너온 보급' },
    { id: 's2', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 5 }, alloy: 440, ether: 190, label: '시장 창고에서 찾은 자재' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'capD', delay: 5 }, alloy: 480, ether: 210, label: '광장 결전 보급' },
  ],
  waves: [
    { id: 'd1', label: '순찰하는 빈 갑옷', trigger: { type: 'time', at: 60 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_hollowGuard', count: 3, spawnInterval: 0.8 }, { unitId: 'en_hollowArcher', count: 3, spawnInterval: 0.6 }] },
    { id: 'd2', label: '어둠에 숨은 허기 무리', trigger: { type: 'time', at: 145 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }] },
    { id: 'd3', label: '어귀 탑을 끄러 온 기병', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 30 }, spawnPointId: 'spN', targetPointId: 'mirrorA', warningLead: 14,
      groups: [{ unitId: 'en_hollowRider', count: 2, spawnInterval: 1.2 }, { unitId: 'en_hollowArcher', count: 3, spawnInterval: 0.6 }] },
    { id: 'd4', label: '시장 탑을 끄러 온 순찰대', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 30 }, spawnPointId: 'spS', targetPointId: 'mirrorB', warningLead: 14,
      groups: [{ unitId: 'en_hollowGuard', count: 4, spawnInterval: 0.8 }, { unitId: 'en_hollowArcher', count: 4, spawnInterval: 0.6 }] },
    { id: 'd5', label: '진지로 도는 기병대', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 95 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_hollowRider', count: 3, spawnInterval: 1.2 }, { unitId: 'en_hollowGuard', count: 3, spawnInterval: 0.8 }] },
    { id: 'd6', label: '종루로 모이는 갑옷', trigger: { type: 'afterObjective', objectiveId: 'capC', delay: 25 }, spawnPointId: 'spE', targetPointId: 'mirrorC', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'en_hollowGuard', count: 5, spawnInterval: 0.7 }, { unitId: 'en_hollowArcher', count: 4, spawnInterval: 0.6 }] },
    { id: 'd7', label: '광장으로 오는 행렬', trigger: { type: 'afterObjective', objectiveId: 'capD', delay: 12 }, spawnPointId: 'spE', targetPointId: 'mirrorD', warningLead: 12,
      groups: [{ unitId: 'en_hollowGuard', count: 6, spawnInterval: 0.6 }, { unitId: 'en_hollowArcher', count: 5, spawnInterval: 0.5 }] },
    { id: 'd8', label: '시장을 덮치는 허기 무리', trigger: { type: 'afterObjective', objectiveId: 'capD', delay: 50 }, spawnPointId: 'spS', targetPointId: 'mirrorB', warningLead: 14,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.2 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'd9', label: '빛을 끄려는 마지막 행렬', trigger: { type: 'afterObjective', objectiveId: 'capD', delay: 90 }, spawnPointId: 'spE', targetPointId: 'mirrorD', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'en_hollowRider', count: 4, spawnInterval: 1 }, { unitId: 'en_hollowGuard', count: 6, spawnInterval: 0.6 }, { unitId: 'en_hollowArcher', count: 4, spawnInterval: 0.5 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '하나', text: '너무 어두워요. 발밑도 안 보여요. 거울탑부터 켜요!' },
    { id: 'r2', trigger: { type: 'time', at: 72 }, who: '벡스', text: '갑옷 안이 비었습니다. 사람이 없어요. 순찰하라는 명령만 남아서 걷는 겁니다.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 4 }, who: '하나', text: '불이 들어왔어요! 밝은 데서는 갑옷이 제 힘을 못 써요.', tone: 'good' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 4 }, who: '룩', text: '이상하군요. 무너진 집은 있는데 싸운 자국이 없습니다. 이 도시는 져서 비운 게 아닙니다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capC', delay: 5 }, who: '하나', text: '바닥에 회랑이랑 같은 홈이 있어요. 도시 한가운데서 시작해서… 전부 문 쪽으로 가요.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capD', delay: 3 }, who: '관제', text: '빛이 광장까지 닿았습니다. 자리 잡을 때까지 140초. 탑을 지키십시오.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '회랑 끝 도시입니다. 불빛 없음, 생체 반응 없음. 그런데 움직이는 것이 있습니다.' },
      { who: '헬리아', text: '저 지붕을 보시오. 거울이 모두 한곳을 보고 있소. 해가 뜨던 자리라오.' },
      { who: '녹스', text: '우리가 떠나온 곳이니라. 떠난 날의 노래에는 이 도시가 환했다고 하였거늘.' },
      { who: '모르간', text: '거울탑은 멀쩡해요. 비출 빛만 있으면 켜집니다. 회랑의 별빛이라도 끌어와 보죠.' },
      { who: '하나', text: '그럼 켜요. 집에 왔는데 캄캄하면 너무 슬프잖아요.' },
    ],
    outro: [
      { who: '하나', text: '와… 도시가 전부 금빛이에요. 원래 이런 색이었구나.' },
      { who: '헬리아', text: '할머니는 이 빛을 본 적이 없으셨소. 할머니의 할머니도. …내가 대신 보았구려.' },
      { who: '녹스', text: '기록 판이 남아 있도다. 해가 어두워지기 시작한 해, 그리고 굶주림이 온 해. 두 해가 다르니라. 스무 해나.' },
      { who: '룩', text: '해가 먼저 꺼졌고, 아귀는 나중에 왔다는 말입니까? 우리는 거꾸로 알고 있었군요.' },
      { who: '관제', text: '동쪽 제단에서 약한 열이 잡힙니다. 식은 도시에서 딱 한 곳만 따뜻합니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bDmFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 300, frontierData: 52 } },
    { id: 'bDmBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 270, frontierData: 46 } },
    { id: 'bDmKills', type: 'kills', count: 78, label: '적 78기 처치', reward: { commanderExp: 280, frontierData: 49 } },
  ],
  rewards: { commanderExp: 4550, frontierData: 715, firstClearBonus: { commanderExp: 2500, frontierData: 450 } },
};

export default mission;
