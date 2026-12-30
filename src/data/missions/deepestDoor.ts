import type { MissionDef } from '../../engine/types';

/**
 * 16장 첫 작전 (5.11): 가장 깊은 문. 굴 맨 아래, 선주의 방 문 앞. 문을 여는 돌 장치 셋을 쥔다(점령 셋).
 * 굴이 쉬지 않고 무너진다(collapses 넷 — 장치 둘레마다, 무너진 구멍에서 미친 무리가 솟는다).
 * 셋을 다 쥐면 문이 열리는 동안 버틴다(버티기). 오드라가 굴을 받쳐 지름길 둘을 연다(tunnels).
 */
const mission: MissionDef = {
  id: 'deepestDoor',
  name: '가장 깊은 문',
  chapter: 16,
  enemyBoost: { hp: 0.4, damage: 0.18 },
  briefing:
    '굴 맨 아래, 선주의 방 문 앞이다. 문은 돌 장치 셋으로 잠겨 있다. 뿌리가 굴 천장을 파고들어 굴이 쉬지 않고 무너진다. 장치를 하나씩 쥐고, 셋을 다 쥐면 문이 열릴 때까지 버텨라.',
  notes: [
    '붉은 원은 몇 초 뒤 무너지고, 그 구멍에서 미친 무리가 솟는다. 원 밖으로 피하라.',
  ],
  order: 51,
  recommendedLevel: 20,
  startResources: { alloy: 580, ether: 260 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 1.2,
  tunnels: [
    { id: 'odraN', a: { x: 620, y: 520 }, b: { x: 1700, y: 280 }, radius: 75, travel: 3, label: '오드라가 받친 북쪽 굴' },
    { id: 'odraS', a: { x: 620, y: 1300 }, b: { x: 1700, y: 1540 }, radius: 75, travel: 3, openAfter: 'capN', label: '오드라가 받친 남쪽 굴' },
    // 미친 무리가 쓰는 굴: 문 너머에서 진지 앞으로 솟는다
    { id: 'rotW', a: { x: 3050, y: 900 }, b: { x: 900, y: 900 }, radius: 70, travel: 4, side: 'enemy', label: '미친 무리의 굴' },
  ],
  collapses: [
    // 5.196.1 남쪽과 문 앞은 제 차례가 온 뒤부터 무너진다: 셋이 한꺼번에 솟으면 갈 수 없는 두 곳에 적이 끝없이 쌓였다
    { id: 'cN', pos: 'stoneN', radius: 120, warn: 3, damage: 170, blockFor: 7, at: 40, every: 13, spread: 320, spawnWave: 'holeN', spawnTimes: 8, until: 'capN' },
    { id: 'cS', pos: 'stoneS', radius: 120, warn: 3, damage: 170, blockFor: 7, after: 'capN', at: 10, every: 14, spread: 320, spawnWave: 'holeS', spawnTimes: 8, until: 'capS' },
    { id: 'cE', pos: 'stoneE', radius: 130, warn: 3, damage: 180, blockFor: 7, after: 'capS', at: 10, every: 12, spread: 340, spawnWave: 'holeE', spawnTimes: 8, until: 'capE' },
    { id: 'cMid', pos: 'midHall', radius: 140, warn: 2.5, damage: 150, blockFor: 6, at: 90, every: 17, spread: 600 },
    // 문이 열리는 동안 천장이 크게 흔들린다
    { id: 'cDoor', pos: 'door', radius: 150, warn: 3, damage: 200, blockFor: 8, after: 'capE', at: 8, every: 10, spread: 420 },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1611,
      biome: 'volcano',
      blockers: [
        [{ x: 1150, y: 560 }, { x: 1320, y: 540 }, { x: 1340, y: 760 }, { x: 1170, y: 780 }],
        [{ x: 1150, y: 1040 }, { x: 1320, y: 1020 }, { x: 1340, y: 1260 }, { x: 1170, y: 1280 }],
        [{ x: 2450, y: 300 }, { x: 2620, y: 280 }, { x: 2640, y: 520 }, { x: 2470, y: 540 }],
        [{ x: 2450, y: 1280 }, { x: 2620, y: 1260 }, { x: 2640, y: 1500 }, { x: 2470, y: 1520 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 맨 아래 진지', hp: 13000, turret: { damage: 74, cooldown: 0.8, range: 300 } },
      { id: 'stoneN', kind: 'relay', post: 'pillar', pos: { x: 1900, y: 380 }, radius: 95, label: '북쪽 돌 장치', captureTime: 14,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_thrower', count: 3 }, { unitId: 'cd_jaw', count: 6 }] },
      { id: 'stoneS', kind: 'relay', post: 'pillar', pos: { x: 1900, y: 1420 }, radius: 95, label: '남쪽 돌 장치', captureTime: 14,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_inker', count: 3 }, { unitId: 'cd_tendril', count: 6 }] },
      { id: 'stoneE', kind: 'relay', post: 'pillar', pos: { x: 2400, y: 900 }, radius: 100, label: '문 앞 돌 장치', captureTime: 18,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_spitter', count: 3 }, { unitId: 'cd_worm', count: 6 }] },
      { id: 'midHall', kind: 'waypoint', pos: { x: 1500, y: 900 }, radius: 60, label: '무너지는 굴방' },
      { id: 'door', kind: 'waypoint', pos: { x: 2900, y: 900 }, radius: 130, label: '선주의 방 문' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 300 }, radius: 60, label: '맨 아래 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 820, y: 1500 }, radius: 60, label: '맨 아래 에테르', captureTime: 6, etherPerSecond: 1.6 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1550, y: 1600 }, radius: 60, label: '무너진 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1600, y: 180 }, radius: 60, label: '문그늘 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 600 }, radius: 60, direction: 'east', label: '문 너머 굴' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 100 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1700 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'stoneN', label: '북쪽 돌 장치 쥐기' },
    { id: 'capS', type: 'capture', pointId: 'stoneS', label: '남쪽 돌 장치 쥐기' },
    { id: 'capE', type: 'capture', pointId: 'stoneE', label: '문 앞 돌 장치 쥐기' },
    { id: 'open', type: 'holdOut', duration: 120, label: '선주의 방 문이 열리는 동안 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 맨 아래 진지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 120 }, alloy: 320, ether: 160, label: '오드라가 굴로 밀어 올린 에테르' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 4 }, alloy: 400, ether: 160, label: '잠깬터 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 3 }, alloy: 460, ether: 180, label: '모르간 공병대 보급' },
  ],
  waves: [
    { id: 'd01', label: '미친 굴벌레 떼', trigger: { type: 'time', at: 70 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'cd_worm', count: 7, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'd02', label: '굴로 솟은 사냥 무리', trigger: { type: 'time', at: 180 }, spawnPointId: 'spE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 2, spawnInterval: 0.6 }] },
    { id: 'd03', label: '돌 장치를 되찾으려는 무리', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 40 }, spawnPointId: 'spNE', targetPointId: 'stoneN', warningLead: 16,
      groups: [{ unitId: 'cd_trapper', count: 2, spawnInterval: 1 }, { unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }] },
    { id: 'd04', label: '굴착 거수', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 30 }, spawnPointId: 'spSE', targetPointId: 'stoneS', warningLead: 18,
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }, { unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }] },
    { id: 'd05', label: '진지를 노리는 알집 운반자', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 70 }, spawnPointId: 'spE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_eggsac', count: 1 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'd06', label: '문을 막으려는 무리', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 15 }, spawnPointId: 'spE', targetPointId: 'stoneE', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 'd07', label: '문 너머 늪 거수', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 60 }, spawnPointId: 'spSE', targetPointId: 'stoneE', warningLead: 16,
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_inker', count: 3, spawnInterval: 0.8 }, { unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }] },
    { id: 'd08', label: '마지막 무리', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 95 }, spawnPointId: 'spNE', targetPointId: 'stoneE', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_digger', count: 1 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
    // 무너진 구멍에서 솟는 무리
    { id: 'holeN', label: '북쪽 구멍의 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'stoneN', targetPointId: 'stoneN', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_worm', count: 2 }] },
    { id: 'holeS', label: '남쪽 구멍의 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'stoneS', targetPointId: 'stoneS', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_tendril', count: 2 }] },
    { id: 'holeE', label: '문 앞 구멍의 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'stoneE', targetPointId: 'stoneE', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_worm', count: 2 }, { unitId: 'cd_jaw', count: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '굴 맨 아래 도착. 천장 균열이 계속 넓어집니다. 무너지는 자리를 표시하겠습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 30 }, who: '모르간', text: '돌 장치 셋이 문 빗장이에요. 셋이 같이 돌아야 열려요. 하나라도 놓치면 처음부터예요.' },
    { id: 'r3', trigger: { type: 'time', at: 100 }, who: '오드라', text: '천장. 받친다. 오래는. 못 한다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 3 }, who: '하나', text: '장치 하나 돌아가요! 문 너머에서… 바람 소리가 나요. 땅 밑인데요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 3 }, who: '셀린', text: '장치 무늬가 우르샤 촉수 무늬랑 같아요. 처음부터 이어져 있던 거예요.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 3 }, who: '관제', text: '장치 셋 모두 회전. 문이 열립니다. 열리는 동안 천장이 크게 흔들립니다. 버티십시오.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 50 }, who: '벡스', text: '천장이 내 머리 위로만 떨어지는 것 같은데, 기분 탓이지?' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 100 }, who: '우르샤', text: '…열린다. …오래. 기다렸다.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '굴 맨 아래입니다. 뿌리가 모두 이 문을 향해 뻗어 있습니다.' },
      { who: '오드라', text: '여기. 우리가. 태어난. 곳. 기억. 흐리다.' },
      { who: '모르간', text: '선주가 만든 문이에요. 닻 일곱 개랑 같은 손이 깎았어요. 이건 제가 열 수 있어요.' },
      { who: '로건', text: '천장이 언제 내려앉을지 몰라. 다친 병력은 바로 뒤로 빼라.' },
    ],
    outro: [
      { who: '관제', text: '선주의 방 문이 열렸습니다. 안쪽 공기는 차갑고, 마릅니다.' },
      { who: '하나', text: '벽마다 글자가 있어요. 닻에 새겨진 그 글씨예요. …읽을 수 있을 것 같아요.' },
      { who: '오드라', text: '들어가라. 우리는. 문을. 받친다.' },
      { who: '모르간', text: '그런데 방 안쪽까지 뿌리가 감겨 있어요. 읽으려면 그것부터 걷어 내야겠네요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bDdFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 240, frontierData: 40 } },
    { id: 'bDdHold', type: 'holdPoints', pointIds: ['stoneN', 'stoneS', 'stoneE'], label: '돌 장치 셋을 한꺼번에 쥐고 있기', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bDdKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 230, frontierData: 38 } },
  ],
  rewards: {
    commanderExp: 3700,
    frontierData: 580,
    firstClearBonus: { commanderExp: 1900, frontierData: 360 },
  },
};

export default mission;
