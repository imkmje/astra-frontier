import type { MissionDef } from '../../engine/types';

/**
 * 14장 마지막 작전: 검은 젖줄. 뿌리에 먹혀 미친 굴의 어미 「검은 젖줄」 — 오드라의 자매.
 * 어미의 굴 둘레 핏빛 알집 셋(파괴 목표)을 먼저 부순다. 알집이 다 터지면 어미가 굴에서 기어 나온다(보스, cd_blackMother).
 * 어미는 미친 굴벌레를 뿜고, 체력 66%·33% 아래에서 둘레에 뿌리 번짐을 넓힌다. 어미가 나온 뒤로는 어미 굴 둘레 천장이 무너진다.
 * 결말: 오드라 「…자매. 잘 가라.」 짧게 땅이 운다.
 */
const mission: MissionDef = {
  id: 'blackMother',
  name: '검은 젖줄',
  chapter: 14,
  enemyBoost: { hp: 0.05, damage: 0.05 },
  briefing:
    '오드라의 자매였던 굴의 어미가 뿌리에 먹혔다. 이제 「검은 젖줄」이라 불리는 그 어미는 굴 동쪽 끝에서 핏빛 알집을 낳아 미친 새끼를 뿜는다. 어미의 굴 둘레 알집 셋을 먼저 부숴라. 알집이 모두 터지면 어미가 굴에서 기어 나온다.',
  notes: [
    '알집 둘레에는 뿌리가 번져 있다.',
    '어미는 새끼를 끝없이 뿜고, 깎일수록 둘레에 뿌리를 넓게 번지게 한다. 새끼를 끊으며 뿌리 밖에서 싸워라.',
  ],
  order: 47,
  recommendedLevel: 19,
  startResources: { alloy: 520, ether: 200 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1416,
      biome: 'shadow',
      blockers: [
        [{ x: 1150, y: 300 }, { x: 1300, y: 280 }, { x: 1320, y: 560 }, { x: 1170, y: 580 }],
        [{ x: 1150, y: 1220 }, { x: 1300, y: 1200 }, { x: 1320, y: 1480 }, { x: 1170, y: 1500 }],
        [{ x: 2150, y: 620 }, { x: 2280, y: 600 }, { x: 2300, y: 720 }, { x: 2170, y: 740 }],
        [{ x: 2150, y: 1080 }, { x: 2280, y: 1060 }, { x: 2300, y: 1180 }, { x: 2170, y: 1200 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '둥지 앞 진지', hp: 9000, turret: { damage: 70, cooldown: 0.8, range: 270 } },
      { id: 'sacN', kind: 'core', look: 'sac', pos: { x: 1750, y: 380 }, radius: 85, label: '핏빛 알집 (북)', hp: 5400,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_eggsac', count: 2 }, { unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_spitter', count: 2 }] },
      { id: 'sacS', kind: 'core', look: 'sac', pos: { x: 1750, y: 1420 }, radius: 85, label: '핏빛 알집 (남)', hp: 5400,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_eggsac', count: 2 }, { unitId: 'cd_trapper', count: 1 }, { unitId: 'cd_jaw', count: 3 }] },
      { id: 'sacE', kind: 'core', look: 'sac', pos: { x: 2450, y: 900 }, radius: 90, label: '핏빛 알집 (어미 앞)', hp: 6600,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_eggsac', count: 2 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_thrower', count: 3 }] },
      { id: 'lair', kind: 'waypoint', pos: { x: 2800, y: 900 }, radius: 110, label: '검은 젖줄의 굴' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 400 }, radius: 60, label: '진지 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1400 }, radius: 60, label: '진지 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1450, y: 900 }, radius: 60, label: '굴 한가운데 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 2300, y: 1550 }, radius: 60, label: '알집 곁 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '어미의 굴 뒤' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 90 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1710 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 900, y: 60 }, radius: 50, direction: 'north' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'sac1', type: 'destroy', pointId: 'sacN', label: '북쪽 핏빛 알집 부수기' },
    { id: 'sac2', type: 'destroy', pointId: 'sacS', label: '남쪽 핏빛 알집 부수기' },
    { id: 'sac3', type: 'destroy', pointId: 'sacE', label: '어미 앞 핏빛 알집 부수기' },
    { id: 'boss', type: 'bossRush', label: '미친 굴의 어미 「검은 젖줄」 쓰러뜨리기', targetPointId: 'lair',
      stages: [{ unitId: 'cd_blackMother', spawnAt: 'lair', intermission: 8, escorts: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_jaw', count: 3 }] }] },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '둥지 앞 진지를 지켜라' },
  ],
  // 어미가 나오면 굴 천장이 무너진다
  collapses: [
    { id: 'bmRoof', pos: 'lair', radius: 110, warn: 3, damage: 130, blockFor: 8, after: 'sac3', at: 25, every: 40, spread: 450 },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'sac1', delay: 3 }, alloy: 340, ether: 120, label: '마을 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'sac2', delay: 3 }, alloy: 380, ether: 140, label: '깨어난 새끼들이 물어 온 광석' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 3 }, alloy: 460, ether: 170, label: '결전 보급' },
    { id: 'sup4', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 90 }, alloy: 300, ether: 220, label: '오드라의 일꾼들이 캐 온 에테르' },
  ],
  waves: [
    { id: 'm01', label: '어미의 새끼들', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'cd_worm', count: 10, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'm02', label: '북쪽 굴의 무리', trigger: { type: 'time', at: 95 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 15, tactic: 'flank',
      groups: [{ unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }] },
    { id: 'm03', label: '알집을 지키는 무리', trigger: { type: 'afterObjective', objectiveId: 'sac1', delay: 15 }, spawnPointId: 'spSE', targetPointId: 'sacS', warningLead: 15, tactic: 'muster',
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'm04', label: '진지를 노리는 알집 운반자', trigger: { type: 'afterObjective', objectiveId: 'sac1', delay: 60 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_eggsac', count: 1 }, { unitId: 'cd_tendril', count: 5, spawnInterval: 0.3 }] },
    { id: 'm05', label: '어미 앞 수비대', trigger: { type: 'afterObjective', objectiveId: 'sac2', delay: 15 }, spawnPointId: 'spE', targetPointId: 'sacE', warningLead: 15, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }] },
    { id: 'm06', label: '양 날개의 무리', trigger: { type: 'afterObjective', objectiveId: 'sac2', delay: 55 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.8 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
    { id: 'm07', label: '어미를 지키는 거수', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 25 }, spawnPointId: 'spSE', targetPointId: 'lair', warningLead: 16,
      groups: [{ unitId: 'cd_trapper', count: 2, spawnInterval: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }] },
    { id: 'm08', label: '빈 진지를 노리는 무리', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 70 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '굴 동쪽 끝에서 큰 맥박이 잡힙니다. 알집 셋이 그 맥박에 맞춰 부풀고 있습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 15 }, who: '오드라', text: '자매. 함께 팠다. 이 굴. …이제. 아니다.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'sac1', delay: 2 }, who: '셀린', text: '알집 안의 아이들은 이미 뿌리에 감겨 있었어요. 깨어나지 못하게 해 주는 게… 맞아요. 맞을 거예요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'sac2', delay: 2 }, who: '모르간', text: '알집 밑에 뿌리가 굵은 밧줄처럼 깔려 있어요. 전부 어미 굴로 이어져요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 2 }, who: '관제', text: '알집 셋 모두 파괴. 굴 동쪽 끝에서 어미가 몸을 일으킵니다! 천장이 무너지기 시작합니다.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 30 }, who: '크쉬르', text: '어미. 배고프다. 끝없이. …나도. 알았다. 그 배고픔.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 70 }, who: '로건', text: '뿌리 위에 오래 서 있으면 안 돼! 다친 애들은 뿌리 밖으로 빼서 숨 돌리게 해라.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'sac3', delay: 110 }, who: '우르샤', text: '…아프… 다…' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '굴 동쪽 끝, 「검은 젖줄」의 굴입니다. 오드라의 자매였던 굴의 어미입니다.' },
      { who: '오드라', text: '먹혔다. 자매. 끝내라. …내 손으로는. 못 한다.' },
      { who: '셀린', text: '어미가 낳는 아이들은 처음부터 뿌리에 감겨 태어나요. 알집부터 막아야 해요.' },
      { who: '벡스', text: '오드라 씨 자매라면서요. …알았어요. 대신 해 드릴게요.' },
    ],
    outro: [
      { who: '관제', text: '「검은 젖줄」 쓰러짐. 둘레의 뿌리가 시들어 걷힙니다.' },
      { who: '셀린', text: '숨이 멎기 전에 눈빛이 맑아졌어요. 아주 잠깐이었어요.' },
      { who: '오드라', text: '…자매. 잘 가라.' },
      { who: '관제', text: '땅이 짧게 울립니다. …진동이 아닙니다. 오드라가 우는 소리입니다.' },
      { who: '모르간', text: '시든 뿌리가 끊긴 자리를 봤어요. 여기가 끝이 아니에요. 더 굵은 뿌리가 더 아래로 뻗어 있어요.' },
      { who: '관제', text: '14장 완료. 뿌리는 굴 가장 깊은 곳, 오래된 무언가를 향해 뻗어 있습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bBmFast', type: 'finishWithin', seconds: 840, label: '14분 안에 승리', reward: { commanderExp: 260, frontierData: 42 } },
    { id: 'bBmBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 230, frontierData: 38 } },
    { id: 'bBmKills', type: 'kills', count: 55, label: '적 55기 처치', reward: { commanderExp: 240, frontierData: 40 } },
  ],
  rewards: {
    commanderExp: 3300,
    frontierData: 530,
    firstClearBonus: { commanderExp: 1900, frontierData: 330 },
  },
};

export default mission;
