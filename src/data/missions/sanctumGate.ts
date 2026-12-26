import type { MissionDef } from '../../engine/types';

/** 3장 마지막 작전: 성소 문의 봉인석 둘을 풀면 문지기 「아르콘」이 나온다 (보호막이 두껍고 부하를 부르는 보스) */
const mission: MissionDef = {
  id: 'sanctumGate',
  name: '성소의 문',
  chapter: 3,
  briefing:
    '절벽 아래 성소의 문. 양쪽 봉인석을 점령해 문을 열면, 문지기 「아르콘」이 직접 막아선다. 아르콘은 보호막이 아주 두껍고 빨리 차오르며, 싸우는 내내 파편 수호체를 불러낸다. 화력을 한곳에 모아 보호막을 한 번에 벗겨라.',
  order: 10,
  recommendedLevel: 10,
  startResources: { alloy: 360, ether: 130 },
  baseAlloyPerSecond: 7.5,
  map: {
    width: 2700,
    height: 1700,
    terrain: {
      contourSeed: 10303,
      biome: 'ash',
      blockers: [
        [{ x: 1000, y: 700 }, { x: 1160, y: 680 }, { x: 1180, y: 1000 }, { x: 1020, y: 1020 }],
        [{ x: 1900, y: 0 }, { x: 2700, y: 0 }, { x: 2700, y: 380 }, { x: 2150, y: 440 }],
        [{ x: 1900, y: 1700 }, { x: 2150, y: 1260 }, { x: 2700, y: 1320 }, { x: 2700, y: 1700 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 850 }, radius: 100, label: '절벽 아래 지휘소', hp: 5400, turret: { damage: 34, cooldown: 0.8, range: 260 } },
      { id: 'sealN', kind: 'relay', post: 'pillar', pos: { x: 1500, y: 420 }, radius: 90, label: '북쪽 봉인석', captureTime: 16,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'sealS', kind: 'relay', post: 'pillar', pos: { x: 1500, y: 1280 }, radius: 90, label: '남쪽 봉인석', captureTime: 16,
        garrison: [{ unitId: 'en_obelisk', count: 2 }, { unitId: 'en_spear', count: 2 }, { unitId: 'en_shard', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 580, y: 420 }, radius: 60, label: '서북 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 580, y: 1280 }, radius: 60, label: '서남 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1700, y: 850 }, radius: 60, label: '문 앞 에테르', captureTime: 9, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 2640, y: 850 }, radius: 70, direction: 'east', label: '성소의 문' },
      { id: 'spNE', kind: 'spawn', pos: { x: 1800, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spSE', kind: 'spawn', pos: { x: 1800, y: 1640 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'sealN', label: '북쪽 봉인석 점령' },
    { id: 'capS', type: 'capture', pointId: 'sealS', label: '남쪽 봉인석 점령' },
    { id: 'boss', type: 'intercept', waveIds: ['s06', 's07'], maxLeaks: 99, label: '문지기 「아르콘」 처치' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '지휘소를 지켜라' },
  ],
  waves: [
    { id: 's01', label: '문 앞 파편', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_shard', count: 12, spawnInterval: 0.35 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 's02', label: '북쪽 절벽 순찰', trigger: { type: 'time', at: 140 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.4 }] },
    { id: 's03', label: '방벽 행렬', trigger: { type: 'time', at: 240 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 3, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 's04', label: '봉인 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 15 }, spawnPointId: 'spNE', targetPointId: 'sealN', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 's05', label: '남쪽 포격 결정', trigger: { type: 'time', at: 360 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_obelisk', count: 2, spawnInterval: 3 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 's06', label: '문지기 「아르콘」', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 25,
      groups: [{ unitId: 'en_archon', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.35 }] },
    { id: 's07', label: '성소 친위대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 85 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_obelisk', count: 1 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.7 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '봉인석 두 개가 문을 잠그고 있어요. 둘 다 풀면 문이 열립니다… 그리고 문지기가 나와요.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 2 }, who: '벡스', text: '북쪽 봉인 해제! 남은 건 남쪽입니다.', tone: 'good' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 3 }, who: '하나', text: '문이 열리기 시작했어요… 곧 아르콘이 나와요! 보호막이 엄청나요. 병력을 모아 두고, 나오면 한꺼번에 쏘세요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 50 }, who: '룩', text: '스킬을 아껴 뒀다면 지금입니다. 보호막이 벗겨진 순간에 몰아 쓰세요.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '성소의 문 앞입니다. 발굴판의 문양과 같은 모양이 절벽에 새겨져 있습니다.' },
      { who: '하나', text: '문 안쪽에서 아주 큰 신호가 기다리고 있어요. 화가 난 것 같지는 않아요. 그냥… 자기 일을 하는 거예요.' },
      { who: '벡스', text: '지키는 게 일이라면, 우리 일은 지나가는 거죠.' },
    ],
    outro: [
      { who: '하나', text: '…아르콘이 멈췄어요. 마지막에 신호 하나를 문 안쪽으로 보냈어요. 무언가에게 알리듯이.' },
      { who: '하나', text: '…다시 들어 보니 그건 공격 신호가 아니었어요. 경고 같았어요. 문 안쪽의 누군가에게, 조심하라고.' },
      { who: '관제', text: '3장 작전 완료. 잿빛 고원과 성소 입구를 확보했습니다. 문 너머는 아직 아무도 모릅니다.' },
      { who: '룩', text: '지킨다는 건, 지킬 무언가가 있다는 뜻이죠. 다음엔 그걸 보게 되겠군요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bGateFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 160, frontierData: 25 } },
    { id: 'bGateBase', type: 'baseHpAbove', ratio: 0.6, label: '지휘소 내구도 60% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bGateNodes', type: 'holdPoints', pointIds: ['alloyW', 'etherW', 'etherC'], label: '광맥·에테르 3곳 동시 확보', reward: { commanderExp: 100, frontierData: 15 } },
  ],
  rewards: {
    commanderExp: 980,
    frontierData: 140,
    firstClearBonus: { commanderExp: 520, frontierData: 90 },
  },
};

export default mission;
