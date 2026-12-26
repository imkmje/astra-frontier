import type { MissionDef } from '../../engine/types';

/** 3장 첫 작전: 잿빛 고원의 발굴지 세 곳을 확보하면, 땅속에서 잠들어 있던 파수대가 깨어난다 */
const mission: MissionDef = {
  id: 'ashDig',
  name: '잿빛 발굴지',
  chapter: 3,
  briefing:
    '군체가 사라진 뒤, 고원 아래에서 정체 모를 신호가 잡혔다. 화산재에 덮인 발굴지 세 곳을 차례로 확보해 신호의 근원을 찾아라. 발굴이 끝나면 무언가가 깨어날 것이다. 발굴 장비가 철수할 때까지 버텨라.',
  order: 8,
  recommendedLevel: 9,
  startResources: { alloy: 320, ether: 110 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2700,
    height: 1600,
    terrain: {
      contourSeed: 8181,
      biome: 'ash',
      blockers: [
        [{ x: 820, y: 300 }, { x: 1000, y: 260 }, { x: 1040, y: 460 }, { x: 860, y: 500 }],
        [{ x: 1300, y: 1050 }, { x: 1500, y: 1020 }, { x: 1540, y: 1220 }, { x: 1330, y: 1260 }],
        [{ x: 1850, y: 520 }, { x: 2010, y: 500 }, { x: 2040, y: 690 }, { x: 1880, y: 710 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 250, y: 820 }, radius: 100, label: '고원 전진 기지', hp: 5000, turret: { damage: 30, cooldown: 0.8, range: 250 } },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 2000, y: 300 }, radius: 75, label: '궤도 레이더', captureTime: 12 },
      { id: 'digA', kind: 'relay', post: 'drill', pos: { x: 800, y: 900 }, radius: 85, label: '발굴지 1', captureTime: 12,
        garrison: [{ unitId: 'en_shard', count: 6 }] },
      { id: 'digB', kind: 'relay', post: 'drill', pos: { x: 1450, y: 600 }, radius: 85, label: '발굴지 2', captureTime: 14,
        garrison: [{ unitId: 'en_shard', count: 6 }, { unitId: 'en_spear', count: 2 }] },
      { id: 'digC', kind: 'relay', post: 'drill', pos: { x: 2100, y: 1000 }, radius: 85, label: '발굴지 3', captureTime: 16,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 4 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 520, y: 400 }, radius: 60, label: '재 덮인 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherS', kind: 'etherNode', pos: { x: 600, y: 1300 }, radius: 60, label: '남쪽 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'etherN', kind: 'etherNode', pos: { x: 1500, y: 250 }, radius: 60, label: '북쪽 에테르', captureTime: 8, etherPerSecond: 1.8 },
      { id: 'spE', kind: 'spawn', pos: { x: 2640, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2500, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2500, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capA', type: 'capture', pointId: 'digA', label: '발굴지 1 확보' },
    { id: 'capB', type: 'capture', pointId: 'digB', label: '발굴지 2 확보' },
    { id: 'capC', type: 'capture', pointId: 'digC', label: '발굴지 3 확보' },
    { id: 'hold', type: 'holdOut', duration: 120, label: '깨어난 파수대를 막으며 장비 철수' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '고원 전진 기지를 지켜라' },
  ],
  waves: [
    { id: 'a01', label: '잿빛 파편 무리', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_shard', count: 10, spawnInterval: 0.4 }] },
    { id: 'a02', label: '창날 순찰대', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 25 }, spawnPointId: 'spNE', targetPointId: 'digA', warningLead: 18,
      groups: [{ unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.4 }] },
    { id: 'a03', label: '방벽 행렬', trigger: { type: 'time', at: 230 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 'a04', label: '발굴지 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 20 }, spawnPointId: 'spSE', targetPointId: 'digB', warningLead: 18,
      groups: [{ unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 'a05', label: '각성: 동쪽 본대', trigger: { type: 'afterObjective', objectiveId: 'capC', delay: 8 }, spawnPointId: 'spE', targetPointId: 'digC', warningLead: 15,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'a06', label: '각성: 포격 결정', trigger: { type: 'afterObjective', objectiveId: 'capC', delay: 45 }, spawnPointId: 'spNE', targetPointId: 'digC', warningLead: 18,
      groups: [{ unitId: 'en_obelisk', count: 2, spawnInterval: 3 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 'a07', label: '각성: 남동 측면', trigger: { type: 'afterObjective', objectiveId: 'capC', delay: 80 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '발굴지 근처에 흑요석 조각들이 서 있어요. 기계인지 돌인지… 다가가면 움직입니다.' },
    { id: 'r2', trigger: { type: 'time', at: 55 }, who: '룩', text: '저것들, 보호막이 있습니다! 조금씩 긁으면 금방 다시 차요. 한꺼번에 몰아서 때리세요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 2 }, who: '벡스', text: '작은 놈들은 쓰러질 때 터집니다. 보병은 너무 붙지 않게 하세요.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capC', delay: 2 }, who: '하나', text: '신호가… 고원 전체에서 켜졌어요! 땅속에 있던 게 전부 깨어납니다. 장비 철수까지 2분, 버텨 주세요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '군체 신호가 사라진 자리에서 새 신호가 잡혔습니다. 규칙적이고, 아주 오래된 신호입니다.' },
      { who: '하나', text: '생물은 아니에요. 그렇다고 잔해 군단처럼 고장 난 기계도 아니고요. 무언가를… 지키는 소리 같아요.' },
      { who: '룩', text: '고원에 발굴지 세 곳. 거기서 답이 나오겠죠. 조심해서 파 봅시다.' },
    ],
    outro: [
      { who: '하나', text: '장비 회수 완료. 발굴한 판에 같은 문양이 새겨져 있어요. 문, 그리고 그 문을 지키는 자.' },
      { who: '관제', text: '저것들을 "파수대"라 부르겠습니다. 신호는 고원 동쪽 봉화탑들로 이어집니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bDigFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 140, frontierData: 22 } },
    { id: 'bDigBase', type: 'baseHpAbove', ratio: 0.6, label: '전진 기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bDigKills', type: 'kills', count: 60, label: '파수대 60기 처치', reward: { commanderExp: 120, frontierData: 20 } },
  ],
  rewards: {
    commanderExp: 880,
    frontierData: 125,
    firstClearBonus: { commanderExp: 460, frontierData: 80 },
  },
};

export default mission;
