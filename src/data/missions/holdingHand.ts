import type { MissionDef } from '../../engine/types';

/**
 * 15장 마지막 작전 (5.11): 붙잡은 손. 우르샤가 봉인 둘레를 아래에서 붙잡은 채 뿌리에 먹혀 간다.
 * 봉인 가장자리 굴방을 쥔 뒤(점령), 우르샤의 촉수 셋(우리가 지키는 지점 · 하나라도 끊기면 실패)을 지키며
 * 뿌리에 먹힌 큰 짐승 셋을 차례로 쓰러뜨린다(보스 연전 3단계: 「턱」·「진창」·「뚫개」, data/enemies/corruptedDeepCh15.ts).
 * 촉수는 다가오는 적을 스스로 내리친다(turret). 오드라·크쉬르가 중간에 무리를 보낸다(reinforcements).
 * 끝: 모르간 공병대가 촉수를 대신 붙잡을 버팀대를 세운다.
 */
const mission: MissionDef = {
  id: 'holdingHand',
  name: '붙잡은 손',
  chapter: 15,
  enemyBoost: { hp: 0.3, damage: 0.15 },
  briefing:
    '봉인 둘레 가장 깊은 곳. 우르샤가 천 년 동안 봉인을 아래에서 붙잡아 온 자리다. 뿌리가 우르샤를 먹어 들어간다. 봉인 가장자리 굴방을 쥔 다음, 우르샤의 촉수 셋을 지키며 뿌리에 먹힌 큰 짐승 셋을 쓰러뜨려라.',
  notes: [
    '촉수가 하나라도 끊기면 우르샤가 손을 놓친다.',
    '촉수는 가까이 온 적을 스스로 내리치지만 오래 버티지는 못한다.',
    '짐승을 하나 쓰러뜨릴 때마다 뿌리가 느슨해져 촉수가 기운을 되찾는다.',
  ],
  order: 50,
  recommendedLevel: 20,
  startResources: { alloy: 560, ether: 210 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 1.3,
  reinforcements: [
    { id: 'odraBrood', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 60 }, spawnPointId: 'odraNest', targetPointId: 'armS', label: '오드라가 보낸 굴의 무리',
      groups: [{ unitId: 'odr_worm', count: 6 }, { unitId: 'odr_spitter', count: 3 }, { unitId: 'odr_digger', count: 1 }],
      who: '오드라', text: '새끼들. 보낸다. 우르샤. 지켜라.' },
    { id: 'kshirPack', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 300 }, spawnPointId: 'odraNest', targetPointId: 'armN', label: '크쉬르의 새 사냥 무리',
      groups: [{ unitId: 'ksh_jaw', count: 6 }, { unitId: 'ksh_thrower', count: 3 }, { unitId: 'ksh_maw', count: 1 }],
      who: '크쉬르', text: '…새 무리. 배고프지. 않다. 간다.' },
  ],
  tunnels: [
    // 진지 앞에서 남쪽 촉수 곁으로 이어진 오드라의 굴
    { id: 'toSouth', a: { x: 700, y: 1450 }, b: { x: 1950, y: 1500 }, radius: 75, travel: 3, label: '오드라의 굴' },
    // 미친 무리가 쓰는 굴: 봉인 너머에서 진지 남서쪽으로 솟는다
    { id: 'rotW', a: { x: 3050, y: 1650 }, b: { x: 650, y: 1650 }, radius: 70, travel: 4, side: 'enemy', label: '미친 무리의 굴' },
    // 진지 앞에서 북쪽 촉수 곁으로
    { id: 'toNorth', a: { x: 700, y: 350 }, b: { x: 1950, y: 300 }, radius: 75, travel: 3, openAfter: 'edge', label: '북쪽 굴' },
  ],
  collapses: [
    { id: 'seal', pos: 'sealCore', radius: 120, warn: 3, damage: 150, blockFor: 6, after: 'edge', at: 50, every: 30, spread: 520, hits: 'both', spawnWave: 'holeRoot' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1537,
      biome: 'shadow',
      blockers: [
        [{ x: 1100, y: 620 }, { x: 1260, y: 600 }, { x: 1280, y: 820 }, { x: 1120, y: 840 }],
        [{ x: 1100, y: 980 }, { x: 1260, y: 960 }, { x: 1280, y: 1180 }, { x: 1120, y: 1200 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 봉인 아래 진지', hp: 11000, turret: { damage: 72, cooldown: 0.8, range: 300 } },
      { id: 'odraNest', kind: 'waypoint', pos: { x: 520, y: 1500 }, radius: 60, label: '오드라의 새 둥지' },
      { id: 'edge', kind: 'relay', post: 'tunnel', pos: { x: 1500, y: 900 }, radius: 95, label: '봉인 가장자리 굴방', captureTime: 16,
        garrison: [{ unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_inker', count: 3 }, { unitId: 'cd_tendril', count: 8 }, { unitId: 'cd_rootNode', count: 1 }] },
      { id: 'armN', kind: 'waypoint', ally: true, pos: { x: 2100, y: 480 }, radius: 80, label: '우르샤의 촉수 · 북', hp: 11000, turret: { damage: 90, cooldown: 0.9, range: 280 } },
      { id: 'armC', kind: 'waypoint', ally: true, pos: { x: 2350, y: 900 }, radius: 80, label: '우르샤의 촉수 · 가운데', hp: 18000, turret: { damage: 90, cooldown: 0.9, range: 280 } },
      { id: 'armS', kind: 'waypoint', ally: true, pos: { x: 2100, y: 1320 }, radius: 80, label: '우르샤의 촉수 · 남', hp: 11000, turret: { damage: 90, cooldown: 0.9, range: 280 } },
      { id: 'sealCore', kind: 'waypoint', pos: { x: 2750, y: 900 }, radius: 120, label: '봉인 둘레' },
      { id: 'beastN', kind: 'waypoint', pos: { x: 2950, y: 300 }, radius: 80, label: '북쪽 깊은 굴' },
      { id: 'beastS', kind: 'waypoint', pos: { x: 2950, y: 1500 }, radius: 80, label: '남쪽 깊은 굴' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 420 }, radius: 60, label: '진지 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 900, y: 1250 }, radius: 60, label: '진지 앞 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 1550 }, radius: 60, label: '촉수 밑 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1700, y: 250 }, radius: 60, label: '얼음빛 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '봉인 너머 뿌리' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 100 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1700 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'edge', type: 'capture', pointId: 'edge', label: '봉인 가장자리 굴방 쥐기' },
    {
      id: 'beasts', type: 'bossRush', label: '촉수를 지키며 뿌리 짐승 셋 쓰러뜨리기', targetPointId: 'armC',
      mend: { pointIds: ['armN', 'armC', 'armS'], ratio: 0.25, text: '뿌리가 느슨해져 우르샤의 촉수가 기운을 되찾습니다.' },
      stages: [
        { unitId: 'cd15_maw', label: '뿌리 짐승 「턱」', spawnAt: 'beastN', intermission: 40, escorts: [{ unitId: 'cd_jaw', count: 6 }, { unitId: 'cd_trapper', count: 1 }] },
        { unitId: 'cd15_bog', label: '뿌리 짐승 「진창」', spawnAt: 'beastS', intermission: 35, escorts: [{ unitId: 'cd_inker', count: 3 }, { unitId: 'cd_tendril', count: 6 }] },
        { unitId: 'cd15_digger', label: '뿌리 짐승 「뚫개」', spawnAt: 'beastN', intermission: 35, escorts: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_worm', count: 6 }] },
      ],
    },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 진지를 지켜라' },
    { id: 'protectN', type: 'protect', pointId: 'armN', label: '우르샤의 촉수 · 북을 지켜라' },
    { id: 'protectC', type: 'protect', pointId: 'armC', label: '우르샤의 촉수 · 가운데를 지켜라' },
    { id: 'protectS', type: 'protect', pointId: 'armS', label: '우르샤의 촉수 · 남을 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 4 }, alloy: 420, ether: 150, label: '잠깬터 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 240 }, alloy: 460, ether: 170, label: '오드라의 둥지가 보낸 광석' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 460 }, alloy: 500, ether: 180, label: '모르간 공병대 보급' },
  ],
  waves: [
    { id: 'h01', label: '굴로 솟은 촉수 유생 떼', trigger: { type: 'time', at: 60 }, spawnPointId: 'spSE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_tendril', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }] },
    { id: 'h02', label: '굴로 솟은 사냥 무리', trigger: { type: 'time', at: 150 }, spawnPointId: 'spSE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_jaw', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.6 }] },
    { id: 'h03', label: '북쪽 촉수를 무는 무리', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 50 }, spawnPointId: 'spNE', targetPointId: 'armN', warningLead: 16,
      groups: [{ unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'h04', label: '남쪽 촉수를 감는 유생', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 110 }, spawnPointId: 'spSE', targetPointId: 'armS', warningLead: 16,
      groups: [{ unitId: 'cd_tendril', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }] },
    { id: 'h05', label: '진지 뒤 굴벌레', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 180 }, spawnPointId: 'spSE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_eggsac', count: 1 }] },
    { id: 'h06', label: '가운데 촉수로 몰려드는 무리', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 260 }, spawnPointId: 'spE', targetPointId: 'armC', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.6 }] },
    { id: 'h07', label: '북쪽 촉수를 노리는 산낭', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 360 }, spawnPointId: 'spNE', targetPointId: 'armN', warningLead: 18,
      groups: [{ unitId: 'cd_spitter', count: 4, spawnInterval: 0.8 }, { unitId: 'cd_digger', count: 1 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'h08', label: '남쪽 촉수를 노리는 늪 거수', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 460 }, spawnPointId: 'spSE', targetPointId: 'armS', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_inker', count: 3, spawnInterval: 0.8 }, { unitId: 'cd_tendril', count: 8, spawnInterval: 0.3 }] },
    { id: 'holeRoot', label: '봉인 둘레에서 솟은 뿌리 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'sealCore', targetPointId: 'armC', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_tendril', count: 3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '봉인 둘레 진입. 생체 반응 하나가 굴방 전체에 퍼져 있습니다. 우르샤입니다.' },
    { id: 'r2', trigger: { type: 'time', at: 50 }, who: '우르샤', text: '…놓지 않는다.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 3 }, who: '하나', text: '굴방 확보! 촉수 셋이 보여요. 셋 다 뿌리가 감겨서… 떨고 있어요.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 20 }, who: '셀린', text: '우르샤는 손을 놓으면 안 된대요. 놓는 순간 위쪽 땅이 다 흔들린대요. 촉수만큼은 꼭 지켜요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 150 }, who: '우르샤', text: '…무겁다. …그래도.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 220 }, who: '모르간', text: '촉수 대신 붙잡을 버팀대를 짜는 중이에요. 기둥 셋. 시간만 좀 벌어 줘요.' },
    { id: 'r6b', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 265 }, who: '관제', text: '봉인 둘레가 흔들리자 마을 위 흰 빛이 밝아집니다. 하늘에서도 이쪽을 보고 있습니다.' },
    { id: 'r6c', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 280 }, who: '천인 관측자', text: '…봉인 아래에 손이 있었는가. 성소는 위만 보았다. 기록한다.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 330 }, who: '룩', text: '천 년 동안 혼자 저러고 있었다고요? …교대 근무라는 걸 가르쳐 드려야겠네요.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 430 }, who: '로건', text: '우르샤의 촉수가 많이 상했군. 끝나면 내가 좀 봐도 될까? 어떻게 감아야 할지는 모르겠지만.' },
    { id: 'r9', trigger: { type: 'afterObjective', objectiveId: 'edge', delay: 520 }, who: '우르샤', text: '…혼자. …아니다.', tone: 'good' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '「얽힘」 너머, 봉인 둘레 가장 깊은 굴방입니다. 우르샤가 있습니다.' },
      { who: '오드라', text: '우르샤. 가장. 오래된. 놓지. 않았다. 한 번도.' },
      { who: '우르샤', text: '……' },
      { who: '셀린', text: '말할 힘도 없는 거예요. 뿌리가 촉수를 하나씩 먹어 올라가고 있어요.' },
      { who: '모르간', text: '손을 대신 잡아 줄 순 없어도, 손이 기댈 기둥은 세울 수 있어요. 공병대, 준비하세요.' },
    ],
    outro: [
      { who: '관제', text: '뿌리 짐승 셋 모두 격파. 촉수에 감긴 뿌리가 시들기 시작합니다.' },
      { who: '모르간', text: '버팀대 셋, 다 박았어요. 이제 촉수가 기둥에 기대도 봉인은 안 흔들려요.' },
      { who: '우르샤', text: '…가볍다.' },
      { who: '크쉬르', text: '…참았다. 오늘도.' },
      { who: '하나', text: '뿌리가 시들면서 남긴 줄기가 전부 아래를 가리켜요. 우르샤보다 더 아래요. 거기에… 방이 있대요.' },
      { who: '관제', text: '15장 작전 완료. 다음 목표, 굴 맨 아래입니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bHhBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bHhFast', type: 'finishWithin', seconds: 900, label: '15분 안에 승리', reward: { commanderExp: 240, frontierData: 40 } },
    { id: 'bHhKills', type: 'kills', count: 63, label: '적 63기 처치', reward: { commanderExp: 220, frontierData: 36 } },
  ],
  rewards: {
    commanderExp: 3600,
    frontierData: 565,
    firstClearBonus: { commanderExp: 1800, frontierData: 340 },
  },
};

export default mission;
