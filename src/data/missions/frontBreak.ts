import type { MissionDef } from '../../engine/types';

/**
 * 특수 작전 (4.14) 전선 돌파: 잿빛 고원에 남은 파수대 방어선 거점 넷을 서쪽부터 차례로 뺏는다.
 * 거점을 뺏을 때마다 보급이 오고, 파수대가 그 거점을 되찾으러 반격한다 → 뺏고, 지키고, 다음으로.
 */
const mission: MissionDef = {
  id: 'frontBreak',
  name: '파수대 방어선 돌파',
  chapter: 90,
  briefing:
    '잿빛 고원 동쪽에 파수대가 아직 방어선을 치고 있다. 거점 넷을 서쪽부터 하나씩 뺏어 전선을 밀어내라. 거점을 뺏으면 보급이 오지만, 파수대도 곧바로 되찾으러 온다. 뺏은 거점을 지키며 다음 거점으로 나아가라. 마지막 요새를 무너뜨리면 끝이다.',
  order: 15,
  recommendedLevel: 10,
  startResources: { alloy: 360, ether: 130 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1600,
    terrain: {
      contourSeed: 8855,
      biome: 'ash',
      blockers: [
        [{ x: 900, y: 100 }, { x: 1060, y: 80 }, { x: 1080, y: 500 }, { x: 920, y: 520 }],
        [{ x: 900, y: 1100 }, { x: 1060, y: 1080 }, { x: 1080, y: 1500 }, { x: 920, y: 1520 }],
        [{ x: 1700, y: 600 }, { x: 1860, y: 580 }, { x: 1880, y: 1000 }, { x: 1720, y: 1020 }],
        [{ x: 2500, y: 150 }, { x: 2660, y: 130 }, { x: 2680, y: 480 }, { x: 2520, y: 500 }],
        [{ x: 2500, y: 1120 }, { x: 2660, y: 1100 }, { x: 2680, y: 1450 }, { x: 2520, y: 1470 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 220, y: 800 }, radius: 100, label: '돌파 지휘소', hp: 5600, turret: { damage: 34, cooldown: 0.8, range: 250 } },
      { id: 'line1', kind: 'relay', post: 'outpost', pos: { x: 780, y: 800 }, radius: 85, label: '제1 거점', captureTime: 12,
        garrison: [{ unitId: 'en_shard', count: 8 }, { unitId: 'en_spear', count: 2 }] },
      { id: 'line2', kind: 'relay', post: 'outpost', pos: { x: 1400, y: 450 }, radius: 85, label: '제2 거점', captureTime: 14,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'line3', kind: 'relay', post: 'outpost', pos: { x: 2150, y: 1150 }, radius: 85, label: '제3 거점', captureTime: 16,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'fort', kind: 'core', look: 'fort', pos: { x: 2900, y: 800 }, radius: 100, label: '방어선 요새', hp: 12000,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_obelisk', count: 2 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 500, y: 350 }, radius: 60, label: '재 덮인 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 500, y: 1250 }, radius: 60, label: '고원 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1400, y: 1150 }, radius: 60, label: '중앙 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2150, y: 400 }, radius: 60, label: '동쪽 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3140, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3000, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3000, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'take1', type: 'capture', pointId: 'line1', label: '제1 거점 빼앗기' },
    { id: 'take2', type: 'capture', pointId: 'line2', label: '제2 거점 빼앗기' },
    { id: 'take3', type: 'capture', pointId: 'line3', label: '제3 거점 빼앗기' },
    { id: 'hold3', type: 'holdOut', duration: 120, label: '반격을 막으며 제3 거점 굳히기' },
    { id: 'raze', type: 'destroy', pointId: 'fort', label: '방어선 요새 무너뜨리기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '돌파 지휘소를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'take1', delay: 3 }, alloy: 200, ether: 60, label: '제1 거점 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'take2', delay: 3 }, alloy: 300, ether: 90, label: '제2 거점 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'hold3', delay: 3 }, alloy: 400, ether: 120, label: '총공격 보급' },
  ],
  waves: [
    { id: 'k01', label: '파편 순찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'k02', label: '제1 거점 탈환대', trigger: { type: 'afterObjective', objectiveId: 'take1', delay: 20 }, spawnPointId: 'spNE', targetPointId: 'line1', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.35 }] },
    { id: 'k03', label: '제2 거점 탈환대', trigger: { type: 'afterObjective', objectiveId: 'take2', delay: 20 }, spawnPointId: 'spE', targetPointId: 'line2', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'k04', label: '우회 기습', trigger: { type: 'afterObjective', objectiveId: 'take2', delay: 90 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'k05', label: '제3 거점 반격 1', trigger: { type: 'afterObjective', objectiveId: 'take3', delay: 15 }, spawnPointId: 'spSE', targetPointId: 'line3', warningLead: 15,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'k06', label: '제3 거점 반격 2', trigger: { type: 'afterObjective', objectiveId: 'take3', delay: 70 }, spawnPointId: 'spE', targetPointId: 'line3', warningLead: 16,
      groups: [{ unitId: 'en_obelisk', count: 2, spawnInterval: 3 }, { unitId: 'en_colossus', count: 1 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'k07', label: '요새 수비대 출격', trigger: { type: 'afterObjective', objectiveId: 'hold3', delay: 40 }, spawnPointId: 'spNE', targetPointId: 'line3', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 10, spawnInterval: 0.35 }] },
    { id: 'k08', label: '마지막 저항', trigger: { type: 'afterObjective', objectiveId: 'hold3', delay: 120 }, spawnPointId: 'spE', targetPointId: 'line3', warningLead: 18,
      groups: [{ unitId: 'en_obelisk', count: 2, spawnInterval: 3 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 12, spawnInterval: 0.35 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '룩', text: '거점 넷. 하나 뺏을 때마다 보급이 오고, 저쪽은 되찾으러 옵니다. 뺏은 곳에 몇 기는 남겨 두세요.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'take2', delay: 2 }, who: '벡스', text: '제2 거점 확보. 남쪽으로 돌아 지휘소를 노리는 놈들이 있을 겁니다.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'take3', delay: 2 }, who: '관제', text: '제3 거점 확보. 요새가 총반격에 나섭니다. 2분만 버티면 총공격 보급이 들어갑니다.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '아르콘이 쓰러졌는데도 고원 동쪽 파수대 방어선은 아직 살아 있습니다. 보급로를 열려면 밀어내야 합니다.' },
      { who: '룩', text: '한 칸씩 밀고, 한 칸씩 지킨다. 전선 싸움의 기본이죠.' },
    ],
    outro: [
      { who: '관제', text: '방어선 요새 붕괴. 고원 동쪽 보급로가 열렸습니다.' },
      { who: '벡스', text: '파수대 놈들, 끝까지 자리를 지키더군요. 어떤 면에선 존경스럽습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFbFast', type: 'finishWithin', seconds: 1020, label: '17분 안에 승리', reward: { commanderExp: 170, frontierData: 28 } },
    { id: 'bFbBase', type: 'baseHpAbove', ratio: 0.7, label: '지휘소 내구도 70% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bFbNodes', type: 'holdPoints', pointIds: ['alloyW', 'etherW', 'alloyC', 'etherE'], label: '광맥·에테르 4곳 동시 확보', reward: { commanderExp: 120, frontierData: 18 } },
  ],
  rewards: {
    commanderExp: 1200,
    frontierData: 175,
    firstClearBonus: { commanderExp: 600, frontierData: 110 },
  },
};

export default mission;
