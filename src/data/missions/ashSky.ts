import type { MissionDef } from '../../engine/types';

/** 5장 첫 작전 (4.17): 모라가 하늘로 쏜 신호를 따라 화산대로. 잔해 군단과 파수대 잔당이 같은 신호에 깨어나 함께 몰려온다 */
const mission: MissionDef = {
  id: 'ashSky',
  name: '재가 내리는 하늘',
  chapter: 5,
  /** (4.21.1) 뒤 장일수록 어렵게: 연구 없이 봇 승률 60~85%, 연구를 다 하면 거의 이김 */
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '모라가 가라앉기 전 하늘로 쏜 신호가 화산대의 오래된 증폭탑에 닿았다. 증폭탑은 그 신호를 몇 배로 키워 사방에 뿌리고 있다. 잠들어 있던 잔해 군단과 파수대의 잔당이 그 소리에 깨어났다. 양쪽 안테나를 빼앗아 신호를 흐린 다음, 증폭탑을 무너뜨려라. 이번 적은 머리를 쓴다. 정면만 막지 말고 옆구리를 살펴라.',
  order: 16,
  recommendedLevel: 10,
  startResources: { alloy: 360, ether: 130 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2800,
    height: 1600,
    terrain: {
      contourSeed: 5151,
      biome: 'volcano',
      blockers: [
        [{ x: 850, y: 600 }, { x: 1030, y: 580 }, { x: 1060, y: 1000 }, { x: 880, y: 1020 }],
        [{ x: 1700, y: 180 }, { x: 1880, y: 160 }, { x: 1900, y: 420 }, { x: 1720, y: 440 }],
        [{ x: 1700, y: 1180 }, { x: 1880, y: 1160 }, { x: 1900, y: 1420 }, { x: 1720, y: 1440 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 800 }, radius: 100, label: '화산대 전진 기지', hp: 5400, turret: { damage: 34, cooldown: 0.8, range: 250 } },
      { id: 'antN', kind: 'relay', pos: { x: 1350, y: 380 }, radius: 85, label: '북쪽 안테나', captureTime: 14,
        garrison: [{ unitId: 'en_bulwark', count: 2 }, { unitId: 'en_lancer', count: 2 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'antS', kind: 'relay', pos: { x: 1350, y: 1220 }, radius: 85, label: '남쪽 안테나', captureTime: 14,
        garrison: [{ unitId: 'en_spear', count: 3 }, { unitId: 'en_mender', count: 1 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'amp', kind: 'core', look: 'mast', pos: { x: 2500, y: 800 }, radius: 100, label: '신호 증폭탑', hp: 8000,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_bulwark', count: 2 }, { unitId: 'en_lancer', count: 2 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 520, y: 340 }, radius: 60, label: '식은 용암 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 520, y: 1260 }, radius: 60, label: '유황 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1400, y: 800 }, radius: 60, label: '화구 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'spNE', kind: 'spawn', pos: { x: 2700, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spE', kind: 'spawn', pos: { x: 2740, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2700, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'antN', label: '북쪽 안테나 빼앗기' },
    { id: 'capS', type: 'capture', pointId: 'antS', label: '남쪽 안테나 빼앗기' },
    { id: 'jam', type: 'holdOut', duration: 120, label: '신호를 흐리는 동안 안테나 지키기' },
    { id: 'raze', type: 'destroy', pointId: 'amp', label: '신호 증폭탑 무너뜨리기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '화산대 전진 기지를 지켜라' },
  ],
  waves: [
    { id: 'a01', label: '깨어난 잔해 정찰대', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_shard', count: 8, spawnInterval: 0.4 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1 }] },
    { id: 'a02', label: '돌아오는 방벽대', trigger: { type: 'time', at: 150 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_bulwark', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mender', count: 1 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.4 }] },
    { id: 'a03', label: '안테나 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 25 }, spawnPointId: 'spNE', targetPointId: 'antN', warningLead: 16,
      groups: [{ unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 'a04', label: '모여드는 창날', trigger: { type: 'time', at: 300 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 20, tactic: 'muster',
      groups: [{ unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
    { id: 'a05', label: '흐려지는 신호를 쫓는 무리', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 15 }, spawnPointId: 'spE', targetPointId: 'antS', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.4 }] },
    { id: 'a06', label: '증폭탑 수비대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 80 }, spawnPointId: 'spNE', targetPointId: 'antN', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_bulwark', count: 2, spawnInterval: 1.5 }, { unitId: 'en_lancer', count: 3, spawnInterval: 1 }, { unitId: 'en_mender', count: 1 }] },
    { id: 'a07', label: '마지막 반격', trigger: { type: 'afterObjective', objectiveId: 'jam', delay: 30 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '하늘이 재로 덮였어요. 신호가… 노래처럼 울려요. 잔해 군단도 파수대도 다 이 노래를 듣고 있어요.' },
    { id: 'r2', trigger: { type: 'time', at: 152 }, who: '벡스', text: '저놈들 정면으로 안 와요! 옆으로 크게 돌고 있습니다. 기지 옆구리 조심!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '관제', text: '안테나 둘 확보. 신호를 흐리는 데 2분이 걸립니다. 적은 수비가 얇은 쪽을 노릴 겁니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'jam', delay: 3 }, who: '룩', text: '신호가 약해졌습니다. 이제 증폭탑을 부수죠. 동쪽 끝입니다.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '모라가 하늘로 쏜 신호가 어디에 닿았는지 찾았습니다. 남쪽 화산대, 아주 오래된 증폭탑입니다.' },
      { who: '하나', text: '증폭탑이 그 신호를 키워서 온 행성에 뿌리고 있어요. 그동안 우리가 싸운 것들이… 다시 깨어나고 있어요.' },
      { who: '룩', text: '잔해 군단, 파수대, 군체. 다 같은 노래를 듣는다면, 그 노래를 부르는 쪽을 찾아야겠군요.' },
    ],
    outro: [
      { who: '하나', text: '증폭탑이 무너졌어요. 그런데 신호가 끊기기 직전에, 화산 아래쪽으로 한 번 더 내려갔어요.' },
      { who: '관제', text: '화산 밑에 열원이 하나 더 있습니다. 군체와 허기 무리가 함께 둥지를 튼 곳으로 보입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bAshFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 150, frontierData: 24 } },
    { id: 'bAshBase', type: 'baseHpAbove', ratio: 0.6, label: '전진 기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bAshKills', type: 'kills', count: 60, label: '적 60기 처치', reward: { commanderExp: 140, frontierData: 22 } },
  ],
  rewards: {
    commanderExp: 1080,
    frontierData: 155,
    firstClearBonus: { commanderExp: 570, frontierData: 100 },
  },
};

export default mission;
