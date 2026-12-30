import type { MissionDef } from '../../engine/types';

/**
 * 15장 둘째 작전 (5.11): 얽힘. 우르샤에게 가는 굴을 뿌리 군락 「얽힘」이 막고 있다. 번짐이 아주 넓다.
 * 굴방 셋에 박힌 뿌리 매듭(파괴 목표, 뿌리 마디가 둘레를 덮는다)을 끊어 번짐을 줄인 뒤, 군락 본체 「얽힘」을 부순다(보스 연전 1단계).
 * 「얽힘」은 움직이지 않고, 30초마다·체력 구간마다 뿌리 마디를 사방에 내뻗는다 (cd_tangle).
 * 군락 둘레에는 처음부터 뿌리 마디가 박혀 넓게 번져 있다 (수비대).
 */
const mission: MissionDef = {
  id: 'rootGrove',
  name: '얽힘',
  chapter: 15,
  enemyBoost: { hp: 0.2, damage: 0.1 },
  briefing:
    '우르샤에게 가는 굴을 뿌리 군락 「얽힘」이 통째로 막았다. 검붉은 뿌리가 굴 바닥을 넓게 덮고 있다. 먼저 굴방 셋에 박힌 뿌리 매듭을 끊어 번짐을 줄여라. 그다음 「얽힘」 본체를 부순다.',
  notes: [
    '뿌리 위에 선 우리 병력은 조금씩 체력을 잃고, 미친 무리는 상처가 아문다.',
    '「얽힘」은 쉬지 않고 새 뿌리 마디를 내뻗는다. 마디를 끊으며 다가가라.',
  ],
  order: 49,
  recommendedLevel: 19,
  startResources: { alloy: 560, ether: 260 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 1.3,
  tunnels: [
    // 오드라가 뚫어 준 굴: 진지 남쪽에서 남쪽 매듭 곁으로
    { id: 'odraS', a: { x: 560, y: 1420 }, b: { x: 1500, y: 1520 }, radius: 75, travel: 3, label: '오드라의 굴' },
    // 미친 무리가 쓰는 굴: 동쪽 깊은 곳에서 진지 북쪽으로 솟는다
    { id: 'rotN', a: { x: 3000, y: 200 }, b: { x: 900, y: 300 }, radius: 70, travel: 4, side: 'enemy', label: '미친 무리의 굴' },
  ],
  collapses: [
    { id: 'quake', pos: 'grove', radius: 120, warn: 3, damage: 160, blockFor: 6, at: 200, every: 40, spread: 650, spawnWave: 'holeRot' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1523,
      biome: 'shadow',
      blockers: [
        [{ x: 1150, y: 720 }, { x: 1320, y: 700 }, { x: 1340, y: 1080 }, { x: 1170, y: 1100 }],
        [{ x: 2200, y: 260 }, { x: 2380, y: 240 }, { x: 2400, y: 520 }, { x: 2220, y: 540 }],
        [{ x: 2200, y: 1280 }, { x: 2380, y: 1260 }, { x: 2400, y: 1540 }, { x: 2220, y: 1560 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 굴 진지', hp: 12500, turret: { damage: 72, cooldown: 0.8, range: 300 } },
      { id: 'knotN', kind: 'core', look: 'roots', pos: { x: 1600, y: 420 }, radius: 90, label: '북쪽 뿌리 매듭', hp: 5200,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_spitter', count: 2 }, { unitId: 'cd_worm', count: 5 }] },
      { id: 'knotS', kind: 'core', look: 'roots', pos: { x: 1650, y: 1400 }, radius: 90, label: '남쪽 뿌리 매듭', hp: 5200,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_inker', count: 2 }, { unitId: 'cd_tendril', count: 5 }] },
      { id: 'knotE', kind: 'core', look: 'roots', pos: { x: 2050, y: 900 }, radius: 95, label: '군락 앞 뿌리 매듭', hp: 5600,
        garrison: [{ unitId: 'cd_rootNode', count: 2 }, { unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_eye', count: 1 }, { unitId: 'cd_worm', count: 5 }] },
      { id: 'grove', kind: 'waypoint', pos: { x: 2700, y: 900 }, radius: 160, label: '뿌리 군락 「얽힘」',
        garrison: [{ unitId: 'cd_rootNode', count: 2 }, { unitId: 'cd_tentacle', count: 1 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 420 }, radius: 60, label: '굴 진지 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 820, y: 1300 }, radius: 60, label: '굴 진지 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1000, y: 900 }, radius: 60, label: '뿌리 밖 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1950, y: 1650 }, radius: 60, label: '뿌리 밑 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '군락 너머 굴' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 120 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1700 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cutN', type: 'destroy', pointId: 'knotN', label: '북쪽 뿌리 매듭 끊기' },
    { id: 'cutS', type: 'destroy', pointId: 'knotS', label: '남쪽 뿌리 매듭 끊기' },
    { id: 'cutE', type: 'destroy', pointId: 'knotE', label: '군락 앞 뿌리 매듭 끊기' },
    {
      id: 'tangle', type: 'bossRush', label: '뿌리 군락 「얽힘」 부수기', targetPointId: 'knotE',
      stages: [
        { unitId: 'cd_tangle', label: '뿌리 군락 「얽힘」', spawnAt: 'grove', intermission: 8, escorts: [{ unitId: 'cd_tentacle', count: 2 }, { unitId: 'cd_spitter', count: 4 }] },
      ],
    },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 굴 진지를 지켜라' },
  ],
  supplies: [
    { id: 'sup0', trigger: { type: 'time', at: 120 }, alloy: 300, ether: 160, label: '오드라가 굴로 밀어 올린 에테르' },
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 4 }, alloy: 380, ether: 160, label: '잠깬터 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 3 }, alloy: 460, ether: 170, label: '오드라의 둥지가 보낸 광석' },
  ],
  waves: [
    { id: 'g01', label: '미친 굴벌레 떼', trigger: { type: 'time', at: 60 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'cd_worm', count: 7, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'g02', label: '굴로 솟은 무리', trigger: { type: 'time', at: 170 }, spawnPointId: 'spNE', tunnelId: 'rotN', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.6 }] },
    { id: 'g03', label: '매듭을 지키러 온 무리', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 70 }, spawnPointId: 'spSE', targetPointId: 'knotS', warningLead: 18,
      groups: [{ unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }, { unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }] },
    { id: 'g04', label: '진지를 노리는 알집 운반자', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 130 }, spawnPointId: 'spNE', tunnelId: 'rotN', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_eggsac', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
    { id: 'g05', label: '굴착 거수', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 25 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'cd_digger', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_spitter', count: 4, spawnInterval: 0.8 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
    { id: 'g06', label: '감시안을 단 무리', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 30 }, spawnPointId: 'spSE', targetPointId: 'knotE', warningLead: 16,
      groups: [{ unitId: 'cd_eye', count: 2, spawnInterval: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 8, spawnInterval: 0.3 }] },
    { id: 'g07', label: '군락이 부른 무리', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 110 }, spawnPointId: 'spNE', targetPointId: 'knotE', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_spitter', count: 4, spawnInterval: 0.8 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
    { id: 'holeRot', label: '무너진 구멍의 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'grove', targetPointId: 'playerBase', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_worm', count: 3 }, { unitId: 'cd_tendril', count: 2 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '앞쪽 굴 바닥 육 할이 뿌리로 덮여 있습니다. 붉은 땅 위에 오래 서 있지 마십시오.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 40 }, who: '셀린', text: '뿌리 마디가 땅을 빨아 먹어요. 마디를 끊으면 뿌리가 바로 시들어요. 매듭부터요.' },
    { id: 'r3', trigger: { type: 'time', at: 90 }, who: '오드라', text: '남쪽. 굴. 뚫었다. 써라.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 3 }, who: '모르간', text: '매듭 하나 끊었어요. 번짐이 걷혀요. 이 뿌리, 굴 천장까지 파고들었어요. 버팀 기둥이 다 썩었네요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 3 }, who: '로건', text: '뿌리 위에서 싸운 병력은 체력이 많이 깎였다. 한 번 빼서 숨 돌리게 해라.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 3 }, who: '관제', text: '매듭 셋 모두 끊었습니다. 「얽힘」 본체가 드러납니다.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 12 }, who: '우르샤', text: '…아래. …아프다.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 60 }, who: '벡스', text: '저거 뿌리야, 나무야? 어느 쪽이든 불은 붙겠지!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '우르샤에게 가는 굴이 뿌리로 막혔습니다. 굴 하나를 통째로 덮은 뿌리 군락입니다.' },
      { who: '오드라', text: '얽혔다. 굴이. 숨을. 못 쉰다.' },
      { who: '셀린', text: '군락이 하나의 몸이에요. 매듭을 먼저 끊으면 본체가 약해질 거예요.' },
      { who: '벡스', text: '그러니까 뿌리를 뽑으라는 거잖아. 그거 내 전공이야.' },
    ],
    outro: [
      { who: '관제', text: '「얽힘」 붕괴. 굴이 열렸습니다. 번짐이 빠르게 걷힙니다.' },
      { who: '셀린', text: '뿌리가 전부 한 방향으로 뻗어 있었어요. 더 아래로요. 무언가를 향해서요.' },
      { who: '모르간', text: '굴 벽에 무늬가 있어요. 일곱째 닻에서 본 그 무늬랑 같아요. 선주가 여기까지 내려왔었다는 거죠.' },
      { who: '우르샤', text: '…온다. …좋다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bRgFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bRgBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bRgKills', type: 'kills', count: 65, label: '적 65기 처치', reward: { commanderExp: 220, frontierData: 35 } },
  ],
  rewards: {
    commanderExp: 3500,
    frontierData: 555,
    firstClearBonus: { commanderExp: 1750, frontierData: 330 },
  },
};

export default mission;
