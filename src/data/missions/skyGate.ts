import type { MissionDef } from '../../engine/types';

/**
 * 5장 마지막 작전 (4.17): 하늘문. 여러 단계 + 중간 보급 + 보스 둘.
 * 고리 기둥 둘 확보 → 봉인 버티기 → 문 앞 제단 확보 → 문지기 「아르콘」과 파성기 「붕괴」 처치.
 */
const mission: MissionDef = {
  id: 'skyGate',
  name: '하늘문',
  chapter: 5,
  /** (4.21.1) 뒤 장일수록 어렵게: 연구 없이 봇 승률 60~85%, 연구를 다 하면 거의 이김 */
  enemyBoost: { hp: 0.6, damage: 0.4 },
  briefing:
    '행성 북쪽 끝, 하늘을 향해 선 거대한 고리. 지금까지 깨어난 모든 것이 이 문을 열려고 모였다. 고리 기둥 둘을 잡아 봉인을 걸고, 봉인이 굳는 동안 버텨라. 그다음 문 앞 제단을 빼앗으면 문을 지키던 둘이 나선다. 파수대의 마지막 문지기와 잔해 군단의 파성기다. 긴 작전이다. 중간에 보급선이 들어온다.',
  order: 18,
  recommendedLevel: 10,
  startResources: { alloy: 380, ether: 140 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3000,
    height: 1800,
    terrain: {
      contourSeed: 9191,
      biome: 'ash',
      blockers: [
        [{ x: 950, y: 260 }, { x: 1130, y: 240 }, { x: 1160, y: 540 }, { x: 980, y: 560 }],
        [{ x: 950, y: 1260 }, { x: 1130, y: 1240 }, { x: 1160, y: 1540 }, { x: 980, y: 1560 }],
        [{ x: 2100, y: 360 }, { x: 2260, y: 340 }, { x: 2280, y: 600 }, { x: 2120, y: 620 }],
        [{ x: 2100, y: 1200 }, { x: 2260, y: 1180 }, { x: 2280, y: 1440 }, { x: 2120, y: 1460 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 900 }, radius: 100, label: '하늘문 원정 기지', hp: 6000, turret: { damage: 36, cooldown: 0.8, range: 260 } },
      { id: 'pillarN', kind: 'relay', post: 'pillar', pos: { x: 1450, y: 420 }, radius: 85, label: '북쪽 고리 기둥', captureTime: 14,
        garrison: [{ unitId: 'en_colossus', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'pillarS', kind: 'relay', post: 'pillar', pos: { x: 1450, y: 1380 }, radius: 85, label: '남쪽 고리 기둥', captureTime: 14,
        garrison: [{ unitId: 'en_bulwark', count: 2 }, { unitId: 'en_lancer', count: 2 }, { unitId: 'en_mender', count: 1 }, { unitId: 'en_shard', count: 4 }] },
      { id: 'altar', kind: 'relay', post: 'altar', pos: { x: 2250, y: 900 }, radius: 95, label: '문 앞 제단', captureTime: 18,
        garrison: [{ unitId: 'en_obelisk', count: 1 }, { unitId: 'en_carapace', count: 1 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '재 덮인 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1380 }, radius: 60, label: '고리 아래 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1550, y: 900 }, radius: 60, label: '문 그림자 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2600, y: 300 }, radius: 60, label: '하늘빛 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'gate', kind: 'spawn', pos: { x: 2800, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2850, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2850, y: 1720 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'pillarN', label: '북쪽 고리 기둥 확보' },
    { id: 'capS', type: 'capture', pointId: 'pillarS', label: '남쪽 고리 기둥 확보' },
    { id: 'seal', type: 'holdOut', duration: 300, label: '봉인이 굳는 동안 버티기' },
    { id: 'capAltar', type: 'capture', pointId: 'altar', label: '문 앞 제단 빼앗기' },
    { id: 'boss', type: 'intercept', waveIds: ['s10', 's11'], maxLeaks: 99, label: '문지기 「아르콘」과 파성기 「붕괴」 처치' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '하늘문 원정 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 300, ether: 80, label: '1차 보급선' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 3 }, alloy: 400, ether: 120, label: '2차 보급선' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 2 }, alloy: 400, ether: 150, label: '결전 보급선' },
  ],
  waves: [
    { id: 's01', label: '문을 지키는 파편', trigger: { type: 'time', at: 45 }, spawnPointId: 'gate', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_shard', count: 10, spawnInterval: 0.4 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 's02', label: '기둥 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 20 }, spawnPointId: 'spNE', targetPointId: 'pillarN', warningLead: 16,
      groups: [{ unitId: 'en_bulwark', count: 2, spawnInterval: 1.5 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.4 }] },
    { id: 's03', label: '돌아드는 군체', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 30 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_carapace', count: 1 }, { unitId: 'en_spitter', count: 3, spawnInterval: 0.8 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }] },
    { id: 's04', label: '봉인을 노리는 무리', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 110 }, spawnPointId: 'gate', targetPointId: 'pillarS', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 's05', label: '모이는 거상', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 200 }, spawnPointId: 'spNE', targetPointId: 'pillarN', warningLead: 20, tactic: 'muster',
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 's06', label: '날개 떼', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 270 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_wraith', count: 6, spawnInterval: 0.6 }, { unitId: 'en_lancer', count: 2, spawnInterval: 1 }] },
    { id: 's07', label: '제단 수비대', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 40 }, spawnPointId: 'gate', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_bulwark', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mender', count: 2, spawnInterval: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 's08', label: '제단을 되찾는 무리', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 6 }, spawnPointId: 'spNE', targetPointId: 'altar', warningLead: 12, tactic: 'flank',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 's10', label: '성소 문지기 「아르콘」', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 15 }, spawnPointId: 'gate', targetPointId: 'altar', warningLead: 15,
      groups: [{ unitId: 'en_archon', count: 1 }, { unitId: 'en_shard', count: 6, spawnInterval: 0.4 }] },
    { id: 's11', label: '거대 파성기 「붕괴」', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 60 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_juggernaut', count: 1 }, { unitId: 'en_bulwark', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mender', count: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '긴 작전입니다. 기둥 둘, 봉인 5분, 제단, 그리고 문지기 둘. 병력을 아껴 쓰십시오. 중간에 보급선이 옵니다.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '하나', text: '기둥 둘 다 잡았어요! 봉인을 걸게요. 5분 동안 문이 소리를 질러요. 온갖 것이 몰려올 거예요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 6 }, who: '벡스', text: '봉인 굳었습니다. 문 앞 제단을 빼앗으면 끝장을 볼 수 있어요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 3 }, who: '룩', text: '문이 열립니다… 아르콘입니다. 성소에서 쓰러뜨린 그 문지기가 다시 섰어요!', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 58 }, who: '벡스', text: '남동쪽에서 파성기 붕괴! 기지를 향합니다. 병력을 둘로 나눠야 해요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '하늘문입니다. 이 행성에 처음 내린 개척선도, 아마 이 문을 통해 왔을 겁니다.' },
      { who: '하나', text: '신호가 문을 열려고 해요. 그런데 이상해요. 바깥에서 들어오려는 게 아니라… 안에서 나가려는 것 같아요.' },
      { who: '룩', text: '잔해 군단, 군체, 파수대, 허기 무리. 전부 이 행성에 갇혀 있던 것들이군요. 문을 닫으면 우리도 갇히는 겁니다.' },
      { who: '관제', text: '그래도 닫습니다. 이 행성은 이제 우리 집입니다.' },
    ],
    outro: [
      { who: '하나', text: '아르콘도, 붕괴도 멈췄어요. 신호가… 꺼졌어요. 처음으로 이 행성이 완전히 조용해요.' },
      { who: '하나', text: '…그런데 봉인이 생각보다 단단해요. 우리가 건 힘만이 아니라, 어딘가 다른 데서 힘을 받고 있는 것 같아요.' },
      { who: '관제', text: '5장 작전 완료. 하늘문을 봉인했습니다. 제7개척 방위대, 수고 많았습니다.' },
      { who: '룩', text: '문 너머에 뭐가 있었는지는 끝내 모르겠군요. 뭐, 다음 이야기로 남겨 두죠.' },
    ],
  },
  bonusObjectives: [
    { id: 'bGateFast', type: 'finishWithin', seconds: 1200, label: '20분 안에 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bGateBase', type: 'baseHpAbove', ratio: 0.5, label: '원정 기지 내구도 50% 이상 지키며 승리', reward: { commanderExp: 150, frontierData: 25 } },
    { id: 'bGateKills', type: 'kills', count: 80, label: '적 80기 처치', reward: { commanderExp: 160, frontierData: 28 } },
  ],
  rewards: {
    commanderExp: 1850,
    frontierData: 270,
    firstClearBonus: { commanderExp: 950, frontierData: 170 },
  },
};

export default mission;
