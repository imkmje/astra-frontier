import type { MissionDef } from '../../engine/types';

/**
 * 16장 둘째 작전 (5.11): 선주의 방. 모르간과 하나가 방 한가운데 기록 판을 읽는다(우리가 지키는 지점 · 끊기면 실패).
 * 그동안 방을 감은 뿌리 뭉치 넷(파괴 목표, 뿌리 마디가 둘레를 덮는다)을 끊는다. 뭉치를 끊을 때마다 하나가 기록 한 조각을 읽는다.
 * 기록에서 밝히는 것: 심층족은 선주가 남긴 아래쪽 문지기였고, 우르샤가 그 첫째다. 「누군가는 아래에 남아야 했다」.
 * 남기는 것: 선주가 어디로 갔는지. 마지막 줄은 「우리는 떠나지 않았다. 우리는 ―」에서 끊긴다 (docs/story/phase3-ch13-16.md).
 */
const mission: MissionDef = {
  id: 'firstRoom',
  name: '선주의 방',
  chapter: 16,
  enemyBoost: { hp: 0.4, damage: 0.18 },
  briefing:
    '선주의 방이다. 한가운데 기록 판이 서 있고, 모르간과 하나가 그 앞에서 기록을 읽는다. 뿌리 뭉치 넷이 방을 감고 기록 판을 갉아먹는다. 넷 모두 끊어라. 하나 끊을 때마다 읽을 수 있는 글이 늘어난다.',
  notes: [
    '미친 무리가 기록 판으로 몰려온다. 기록 판(푸른 원)이 무너지면 실패다.',
    '기록 판 곁에는 모르간이 세운 자동 포탑이 있지만 오래 버티지는 못한다.',
  ],
  order: 52,
  recommendedLevel: 20,
  startResources: { alloy: 580, ether: 260 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 1.2,
  tunnels: [
    // 진지에서 방 서쪽 문간으로 곧장 이어진 오드라의 굴
    { id: 'toRoom', a: { x: 620, y: 900 }, b: { x: 1700, y: 900 }, radius: 80, travel: 3, label: '오드라의 굴' },
    // 미친 무리가 쓰는 굴: 방 동쪽 너머에서 북쪽 뭉치 곁으로
    { id: 'rotN', a: { x: 3100, y: 200 }, b: { x: 2000, y: 200 }, radius: 70, travel: 3, side: 'enemy', label: '미친 무리의 굴' },
  ],
  collapses: [
    { id: 'roof', pos: 'desk', radius: 110, warn: 3, damage: 150, blockFor: 6, at: 120, every: 32, spread: 520, spawnWave: 'holeRoom' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1627,
      biome: 'volcano',
      blockers: [
        [{ x: 1950, y: 560 }, { x: 2080, y: 540 }, { x: 2100, y: 680 }, { x: 1970, y: 700 }],
        [{ x: 2600, y: 1120 }, { x: 2730, y: 1100 }, { x: 2750, y: 1240 }, { x: 2620, y: 1260 }],
        [{ x: 1000, y: 300 }, { x: 1160, y: 280 }, { x: 1180, y: 560 }, { x: 1020, y: 580 }],
        [{ x: 1000, y: 1240 }, { x: 1160, y: 1220 }, { x: 1180, y: 1500 }, { x: 1020, y: 1520 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 문 앞 진지', hp: 11500, turret: { damage: 74, cooldown: 0.8, range: 300 } },
      { id: 'desk', kind: 'waypoint', ally: true, pos: { x: 2300, y: 900 }, radius: 90, label: '기록 판 · 모르간과 하나', hp: 22000, turret: { damage: 80, cooldown: 0.8, range: 280 } },
      { id: 'rootW', kind: 'core', look: 'roots', pos: { x: 1850, y: 1250 }, radius: 85, label: '서쪽 뿌리 뭉치', hp: 8000,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_spitter', count: 2 }, { unitId: 'cd_worm', count: 5 }] },
      { id: 'rootN', kind: 'core', look: 'roots', pos: { x: 2350, y: 380 }, radius: 85, label: '북쪽 뿌리 뭉치', hp: 8500,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_thrower', count: 2 }, { unitId: 'cd_jaw', count: 5 }] },
      { id: 'rootS', kind: 'core', look: 'roots', pos: { x: 2450, y: 1450 }, radius: 85, label: '남쪽 뿌리 뭉치', hp: 8500,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_inker', count: 2 }, { unitId: 'cd_tendril', count: 5 }] },
      { id: 'rootE', kind: 'core', look: 'roots', pos: { x: 2850, y: 800 }, radius: 95, label: '천장을 감은 뿌리 뭉치', hp: 10000,
        garrison: [{ unitId: 'cd_rootNode', count: 2 }, { unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_eye', count: 1 }, { unitId: 'cd_worm', count: 5 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 380 }, radius: 60, label: '문 앞 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 620, y: 1420 }, radius: 60, label: '문 앞 에테르', captureTime: 6, etherPerSecond: 1.6 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1500, y: 500 }, radius: 60, label: '방 문간 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1500, y: 1450 }, radius: 60, label: '방 문간 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '방 너머 굴' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3080, y: 120 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3080, y: 1700 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cutW', type: 'destroy', pointId: 'rootW', label: '서쪽 뿌리 뭉치 끊기' },
    { id: 'cutN', type: 'destroy', pointId: 'rootN', label: '북쪽 뿌리 뭉치 끊기' },
    { id: 'cutS', type: 'destroy', pointId: 'rootS', label: '남쪽 뿌리 뭉치 끊기' },
    { id: 'cutE', type: 'destroy', pointId: 'rootE', label: '천장을 감은 뿌리 뭉치 끊기' },
    { id: 'read', type: 'holdOut', duration: 90, pointId: 'desk', label: '하나가 마지막 단을 읽는 동안 기록 판 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 문 앞 진지를 지켜라' },
    { id: 'protectDesk', type: 'protect', pointId: 'desk', label: '기록 판을 지켜라 (모르간과 하나)' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 110 }, alloy: 320, ether: 160, label: '오드라가 굴로 밀어 올린 에테르' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 4 }, alloy: 420, ether: 170, label: '잠깬터 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 4 }, alloy: 460, ether: 180, label: '모르간 공병대 보급' },
  ],
  waves: [
    { id: 'f01', label: '기록 판으로 몰려드는 굴벌레', trigger: { type: 'time', at: 70 }, spawnPointId: 'spE', targetPointId: 'desk', warningLead: 18,
      groups: [{ unitId: 'cd_worm', count: 7, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'f02', label: '굴로 솟은 사냥 무리', trigger: { type: 'time', at: 170 }, spawnPointId: 'spNE', tunnelId: 'rotN', targetPointId: 'desk', warningLead: 16,
      groups: [{ unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 2, spawnInterval: 0.6 }] },
    { id: 'f03', label: '진지를 노리는 무리', trigger: { type: 'time', at: 240 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }] },
    { id: 'f04', label: '기록 판을 노리는 굴착 거수', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 30 }, spawnPointId: 'spE', targetPointId: 'desk', warningLead: 18,
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'f05', label: '감시안을 단 무리', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 90 }, spawnPointId: 'spSE', targetPointId: 'desk', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }] },
    { id: 'f06', label: '늪 거수', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 30 }, spawnPointId: 'spNE', tunnelId: 'rotN', targetPointId: 'desk', warningLead: 16,
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }, { unitId: 'cd_tendril', count: 5, spawnInterval: 0.3 }] },
    { id: 'f07', label: '천장에서 내려온 무리', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 90 }, spawnPointId: 'spE', targetPointId: 'desk', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'f08', label: '판을 노리는 사냥 무리', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 20 }, spawnPointId: 'spNE', tunnelId: 'rotN', targetPointId: 'desk', warningLead: 14,
      groups: [{ unitId: 'cd_jaw', count: 5, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 1 }] },
    { id: 'f09', label: '마지막으로 몰려드는 무리', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 70 }, spawnPointId: 'spSE', targetPointId: 'desk', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'cd_spitter', count: 1 }, { unitId: 'cd_worm', count: 5, spawnInterval: 0.3 }] },
    { id: 'holeRoom', label: '무너진 천장의 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'desk', targetPointId: 'desk', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_worm', count: 2 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '판이 뿌리에 반쯤 덮여 있어요. 보이는 데부터 읽을게요. 모르간 씨는 포탑을 세워 줬어요.' },
    { id: 'r2', trigger: { type: 'time', at: 40 }, who: '하나', text: '「…우리는 문을 닫기로 했다. 문 안쪽의 것이 따라오지 못하게.」 여기까지는 닻에 적힌 것과 같아요.' },
    { id: 'r3', trigger: { type: 'time', at: 100 }, who: '모르간', text: '뿌리가 판 뒤쪽으로 파고들어요. 뭉치를 빨리 끊어 줘요. 글자가 지워지고 있어요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cutW', delay: 3 }, who: '하나', text: '「위의 문은 닻 일곱이 붙잡는다. 그러나 아래의 땅은 누가 붙잡는가.」' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 3 }, who: '하나', text: '「우리는 땅 밑에서 붙잡을 마음을 길렀다. 깊고, 느리고, 놓지 않는 마음을. 그들은 아래의 문지기가 될 것이다.」' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'cutN', delay: 14 }, who: '오드라', text: '…우리. 문지기. 였다.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 3 }, who: '하나', text: '「첫째가 눈을 떴다. 그는 말이 없었다. 다만 손을 뻗어 봉인 둘레를 쥐었고, 놓지 않았다.」' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 14 }, who: '셀린', text: '첫째… 우르샤예요. 천 년 전부터 이 자리였던 거예요.' },
    { id: 'r9', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 24 }, who: '우르샤', text: '…알았다. …잊었을 뿐.' },
    { id: 'r11', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 3 }, who: '관제', text: '뿌리 뭉치 넷 모두 끊었습니다. 하나가 마지막 단을 읽습니다. 판을 지키십시오.', tone: 'warn' },
    { id: 'r12', trigger: { type: 'afterObjective', objectiveId: 'cutE', delay: 60 }, who: '하나', text: '글자가 자꾸 흐려져요… 조금만요. 거의 다 왔어요.' },
    { id: 'r10', trigger: { type: 'afterObjective', objectiveId: 'cutS', delay: 60 }, who: '로건', text: '하나, 손이 떨리는군. 잠깐 쉬어도 된다. 판은 우리가 지킨다.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '선주의 방입니다. 둥근 방 한가운데 돌 판이 서 있고, 뿌리 뭉치 넷이 방을 감고 있습니다.' },
      { who: '하나', text: '닻에서 본 글씨예요. 저, 읽을 수 있어요. 시간만 주세요.' },
      { who: '모르간', text: '제가 하나 곁에 붙어 있을게요. 판 둘레에 포탑 하나 세워 뒀어요. 나머진 여러분이 막아 주세요.' },
      { who: '오드라', text: '여기. 냄새. 안다. 처음. 냄새.' },
    ],
    outro: [
      { who: '관제', text: '기록 판 무사합니다. 미친 무리가 물러났습니다.' },
      { who: '하나', text: '마지막 단이에요. 「문을 닫던 날, 우리는 알았다. 누군가는 아래에 남아야 했다.」' },
      { who: '하나', text: '그리고 맨 끝 줄… 「우리는 떠나지 않았다. 우리는 ―」' },
      { who: '하나', text: '…거기서 끝이에요. 그 뒤는 뿌리가 갉아먹었어요. 한 글자도 안 남았어요.' },
      { who: '모르간', text: '판 뒤로 굵은 뿌리 하나가 더 아래로 내려가요. 이 방을 먹으러 오던 놈들의 뿌리예요. 심장이 저 밑에 있어요.' },
      { who: '우르샤', text: '…끊어라. …같이.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFrFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 240, frontierData: 40 } },
    { id: 'bFrBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bFrKills', type: 'kills', count: 58, label: '적 58기 처치', reward: { commanderExp: 230, frontierData: 38 } },
  ],
  rewards: {
    commanderExp: 3800,
    frontierData: 595,
    firstClearBonus: { commanderExp: 1950, frontierData: 370 },
  },
};

export default mission;
