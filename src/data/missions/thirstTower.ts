import type { MissionDef } from '../../engine/types';

/**
 * 9장 마지막 작전 (5.10): 목마른 탑. 조사 기지 한가운데 흡입 굴착탑을 친다.
 * 흡입관 동력을 감싼 방벽 셋을 부수고(파괴 셋), 움직이지 않는 보스 「목마름」을 쓰러뜨린다.
 * 방벽이 다 무너지면 땅속 덮개가 열리며 탑 본체가 솟는다(보스 연전 한 단계). 싸우는 내내 흡입 드론을 뿜는다(체력 구간마다 더 많이, 광맥을 빨아 스스로 회복).
 * 굴착탑 진동에 미친 결정 군체가 끼어든다. 끝: 탑이 무너지자 마을 광맥 수치가 조금 돌아온다. 세베린 "그 탑은 하나가 아니라네."
 */
const mission: MissionDef = {
  id: 'thirstTower',
  name: '목마른 탑',
  chapter: 9,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.5, damage: 0.32 },
  briefing:
    '조사 기지 한가운데, 흡입관이 땅속으로 들어가는 곳에 굴착탑 「목마름」이 있다. 탑의 동력선을 감싼 방벽 셋을 차례로 부숴라. 방벽이 다 무너지면 땅속에 숨은 탑 본체가 솟아오른다. 그것을 무너뜨려라.',
  notes: [
    '탑은 움직이지 않지만 멀리까지 포를 쏘고, 맞힌 상대의 기운을 빨아들이는 흡입 드론을 뿜는다.',
    '탑의 진동에 미친 결정 군체가 아무나 물어뜯으러 온다.',
  ],
  order: 32,
  recommendedLevel: 14,
  startResources: { alloy: 460, ether: 170 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 9292,
      biome: 'crystal',
      blockers: [
        [{ x: 1100, y: 620 }, { x: 1270, y: 600 }, { x: 1290, y: 840 }, { x: 1120, y: 860 }],
        [{ x: 1100, y: 1000 }, { x: 1270, y: 980 }, { x: 1290, y: 1220 }, { x: 1120, y: 1240 }],
        [{ x: 2420, y: 300 }, { x: 2580, y: 280 }, { x: 2600, y: 560 }, { x: 2440, y: 580 }],
        [{ x: 2420, y: 1240 }, { x: 2580, y: 1220 }, { x: 2600, y: 1500 }, { x: 2440, y: 1520 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 공격 기지', hp: 9200, turret: { damage: 56, cooldown: 0.8, range: 280 } },
      { id: 'wallN', kind: 'core', look: 'generator', pos: { x: 1650, y: 420 }, radius: 85, label: '북쪽 방벽 발전기', hp: 6500,
        garrison: [{ unitId: 'un_shield', count: 3 }, { unitId: 'un_rifle', count: 6 }, { unitId: 'un_walker', count: 1 }] },
      { id: 'wallS', kind: 'core', look: 'generator', pos: { x: 1650, y: 1380 }, radius: 85, label: '남쪽 방벽 발전기', hp: 6500,
        garrison: [{ unitId: 'un_shield', count: 3 }, { unitId: 'un_rifle', count: 6 }, { unitId: 'un_howitzer', count: 2 }] },
      { id: 'wallE', kind: 'core', look: 'generator', pos: { x: 2150, y: 900 }, radius: 95, label: '흡입관 방벽', hp: 8500,
        garrison: [{ unitId: 'un_walker', count: 2 }, { unitId: 'un_shield', count: 4 }, { unitId: 'un_rifle', count: 6 }, { unitId: 'un_siphon', count: 4 }] },
      { id: 'tower', kind: 'waypoint', pos: { x: 2750, y: 900 }, radius: 110, label: '굴착탑 덮개' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 380 }, radius: 60, label: '결정 틈 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1420 }, radius: 60, label: '공격 기지 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1250, y: 300 }, radius: 60, label: '북쪽 평원 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1250, y: 1500 }, radius: 60, label: '마르기 시작한 에테르', captureTime: 10, etherPerSecond: 1.6 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 900, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 900, y: 1740 }, radius: 50, direction: 'south' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'razeN', type: 'destroy', pointId: 'wallN', label: '북쪽 방벽 발전기 부수기' },
    { id: 'razeS', type: 'destroy', pointId: 'wallS', label: '남쪽 방벽 발전기 부수기' },
    { id: 'razeE', type: 'destroy', pointId: 'wallE', label: '흡입관 방벽 부수기' },
    { id: 'boss', type: 'bossRush', label: '흡입 굴착탑 「목마름」 무너뜨리기', targetPointId: 'tower',
      stages: [{ unitId: 'un_thirst', spawnAt: 'tower', intermission: 4, escorts: [{ unitId: 'un_siphon', count: 4 }] }] },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 공격 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 5 }, alloy: 320, ether: 110, label: '1차 보급선' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 5 }, alloy: 380, ether: 130, label: '2차 보급선' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'razeE', delay: 2 }, alloy: 460, ether: 170, label: '결전 보급선' },
  ],
  waves: [
    { id: 't01', label: '기지 순찰대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }] },
    { id: 't02', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 15 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 5, spawnInterval: 0.8 }] },
    { id: 't03', label: '진동에 미친 군체', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 50 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }] },
    { id: 't04', label: '본대 정규 중대', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 15 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 't05', label: '남쪽 군체 날개', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 60 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_wraith', count: 4, spawnInterval: 0.8 }, { unitId: 'en_carapace', count: 2, spawnInterval: 1.5 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.3 }] },
    { id: 't06', label: '굴착탑 경비대', trigger: { type: 'afterObjective', objectiveId: 'razeE', delay: 10 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 't07', label: '탑을 둘러싼 군체', trigger: { type: 'afterObjective', objectiveId: 'razeE', delay: 70 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 3, spawnInterval: 1.5 }, { unitId: 'en_spitter', count: 3, spawnInterval: 1 }, { unitId: 'en_mite', count: 12, spawnInterval: 0.3 }] },
    { id: 't08', label: '양 날개 공격기', trigger: { type: 'afterObjective', objectiveId: 'razeE', delay: 130 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 6, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '오텔', text: '방위대는 지금 연합 시설을 공격하고 있습니다. 이것은 더는 오해가 아닙니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 2 }, who: '하나', text: '북쪽 방벽 무너졌어요! 땅 밑에서 뭔가 크게 웅웅거려요. 탑 본체는 아직 덮개 밑에 있어요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'razeN', delay: 48 }, who: '셀린', text: '군체가 와요! 탑의 진동에 미쳤어요. 저 아이들은 지금 연합 쪽도 물어요.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'razeS', delay: 2 }, who: '관제', text: '남쪽 방벽 붕괴. 탑의 동력이 동쪽 흡입관 방벽 하나에 몰렸습니다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'razeE', delay: 1 }, who: '모르간', text: '마지막 방벽이 무너졌어요! 덮개가 열려요. 탑 본체가 올라와요. 드론에 맞으면 기운을 빨려요!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'razeE', delay: 40 }, who: '벡스', text: '탑이 땅을 빨아서 제 몸을 고쳐요! 쉬지 말고 몰아쳐요!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '조사 기지 한가운데의 굴착탑. 흡입관이 땅으로 들어가는 곳입니다.' },
      { who: '모르간', text: '방벽 셋이 탑의 동력선을 감싸고 있어요. 방벽부터 허물어야 탑이 드러나요.' },
      { who: '셀린', text: '탑이 땅을 울릴 때마다 군체가 괴로워해요. 아이들이 누구든 물어뜯을 거예요. 우리도, 연합도.' },
      { who: '룩', text: '드디어 빨대를 꺾으러 가는군요.' },
    ],
    outro: [
      { who: '관제', text: '흡입 굴착탑 「목마름」 붕괴. 흡입관이 끊겼습니다.' },
      { who: '하나', text: '마을 광맥 수치가… 올라와요! 아주 조금이지만, 올라와요!' },
      { who: '셀린', text: '군체도 조용해졌어요. 다들 땅에 엎드려서 숨을 골라요.' },
      { who: '세베린', text: '세베린 총독이네. 자네들이 부순 탑은 훌륭했지. 하지만 그 탑은 하나가 아니라네.' },
      { who: '관제', text: '9장 완료. 연합 함대가 마을 쪽으로 궤도를 바꾸고 있습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bTtFast', type: 'finishWithin', seconds: 900, label: '15분 안에 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bTtBase', type: 'baseHpAbove', ratio: 0.6, label: '공격 기지 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bTtKills', type: 'kills', count: 80, label: '적 80기 처치', reward: { commanderExp: 210, frontierData: 34 } },
  ],
  rewards: {
    commanderExp: 2700,
    frontierData: 400,
    firstClearBonus: { commanderExp: 1300, frontierData: 250 },
  },
};

export default mission;
