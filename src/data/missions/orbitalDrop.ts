import type { MissionDef } from '../../engine/types';

/**
 * 10장 첫 작전 (5.10): 궤도 낙하. 굴착탑을 잃은 총독파가 보복으로 마을 둘레에 강하 포드를 떨어뜨린다.
 * 8장 「첫 포성」의 궤도 포격 규칙을 더 자주 쓴다. 지켜야 할 곳은 요람호 사람 412명이 사는 마을(기지).
 * 연합 무전 사이로 오텔이 몰래 포격 좌표를 흘려 준다 → 예고가 평소보다 조금 길다(warn 4초).
 * 버티기 → 동쪽 언덕의 강하 유도 비컨 빼앗기 → 마지막 강하 버티기.
 */
const mission: MissionDef = {
  id: 'orbitalDrop',
  name: '궤도 낙하',
  chapter: 10,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.5, damage: 0.33 },
  briefing:
    '굴착탑을 잃은 총독파가 마을에 보복한다. 마을에는 요람호 사람 412명이 산다. 하늘에서 강하 포드가 마을 둘레 아무 데나 떨어지고, 궤도 포격이 쉴 새 없이 내린다. 마을을 지켜라. 누군가 연합 무전에 포격 좌표를 몰래 섞어 보내고 있다.',
  notes: [
    '붉은 원이 보이면 흩어져라. 좌표가 새어 나온 덕에 예고가 평소보다 조금 길다.',
    '버티다 보면 포드를 부르는 유도 비컨이 드러난다. 그것을 빼앗고 마지막 강하를 막아라.',
  ],
  order: 33,
  recommendedLevel: 14,
  startResources: { alloy: 460, ether: 170 },
  baseAlloyPerSecond: 7,
  orbitalStrike: { start: 30, interval: 18, radius: 95, damage: 240, warn: 4, spotterUnitId: 'un_spotter', spotterMul: 0.55 },
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1010,
      biome: 'ash',
      blockers: [
        [{ x: 1150, y: 380 }, { x: 1320, y: 360 }, { x: 1340, y: 600 }, { x: 1170, y: 620 }],
        [{ x: 1150, y: 1200 }, { x: 1320, y: 1180 }, { x: 1340, y: 1420 }, { x: 1170, y: 1440 }],
        [{ x: 2500, y: 600 }, { x: 2660, y: 580 }, { x: 2680, y: 820 }, { x: 2520, y: 840 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 420, y: 900 }, radius: 110, label: '잠깬터 마을 방벽', hp: 7200, turret: { damage: 40, cooldown: 0.8, range: 270 } },
      { id: 'beacon', kind: 'relay', post: 'signal', pos: { x: 2150, y: 900 }, radius: 90, label: '강하 유도 비컨', captureTime: 14,
        garrison: [{ unitId: 'un_shield', count: 3 }, { unitId: 'un_rifle', count: 8 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_spotter', count: 1 }] },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 1750, y: 260 }, radius: 75, label: '연합 궤도 레이더', captureTime: 12 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 700, y: 400 }, radius: 60, label: '마을 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 700, y: 1400 }, radius: 60, label: '되살아나는 광맥', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 1500 }, radius: 60, label: '강하장 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2700, y: 1300 }, radius: 60, label: '언덕 아래 에테르', captureTime: 10, etherPerSecond: 2 },
      // 강하 포드가 떨어지는 자리 (마을 둘레)
      { id: 'podN', kind: 'spawn', pos: { x: 950, y: 200 }, radius: 50, direction: 'north' },
      { id: 'podS', kind: 'spawn', pos: { x: 950, y: 1600 }, radius: 50, direction: 'south' },
      { id: 'podE', kind: 'spawn', pos: { x: 1550, y: 900 }, radius: 50, direction: 'east' },
      { id: 'podNW', kind: 'spawn', pos: { x: 120, y: 200 }, radius: 50, direction: 'northWest' },
      { id: 'podSW', kind: 'spawn', pos: { x: 120, y: 1600 }, radius: 50, direction: 'southWest' },
      { id: 'lz', kind: 'spawn', pos: { x: 3080, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'hold1', type: 'holdOut', duration: 210, label: '강하 포드를 막으며 마을 지키기' },
    { id: 'cap', type: 'capture', pointId: 'beacon', label: '강하 유도 비컨 빼앗기' },
    { id: 'hold2', type: 'holdOut', duration: 120, label: '마지막 강하를 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터 마을을 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 120 }, alloy: 320, ether: 110, label: '마을 비축 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 3 }, alloy: 400, ether: 140, label: '요람호 사람들의 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, alloy: 420, ether: 150, label: '결전 보급' },
  ],
  waves: [
    { id: 'o01', label: '북쪽 강하 포드', trigger: { type: 'time', at: 35 }, spawnPointId: 'podN', targetPointId: 'playerBase', warningLead: 12,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'o02', label: '남쪽 강하 포드', trigger: { type: 'time', at: 70 }, spawnPointId: 'podS', targetPointId: 'playerBase', warningLead: 12,
      groups: [{ unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 5, spawnInterval: 0.4 }] },
    { id: 'o03', label: '동쪽 강하 포드', trigger: { type: 'time', at: 105 }, spawnPointId: 'podE', targetPointId: 'playerBase', warningLead: 12, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'o04', label: '마을 뒤 강하 포드', trigger: { type: 'time', at: 140 }, spawnPointId: 'podSW', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_gunship', count: 3, spawnInterval: 0.8 }] },
    { id: 'o05', label: '포대 강하', trigger: { type: 'time', at: 175 }, spawnPointId: 'podN', targetPointId: 'playerBase', warningLead: 12,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_spotter', count: 1 }, { unitId: 'un_rifle', count: 4, spawnInterval: 0.4 }] },
    { id: 'o06', label: '북서쪽 강하 포드', trigger: { type: 'time', at: 200 }, spawnPointId: 'podNW', targetPointId: 'playerBase', warningLead: 14, tactic: 'weakest',
      groups: [{ unitId: 'un_shield', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'o07', label: '비컨 수비 증원', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 12 }, spawnPointId: 'lz', targetPointId: 'beacon', warningLead: 14,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'o08', label: '빈 마을을 노리는 포드', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 45 }, spawnPointId: 'podS', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'o09', label: '마지막 강하 — 정규 중대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 6 }, spawnPointId: 'podE', targetPointId: 'playerBase', warningLead: 12, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 3, spawnInterval: 1.5 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'o10', label: '마지막 강하 — 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 40 }, spawnPointId: 'spNE', targetPointId: 'beacon', warningLead: 14, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 6, spawnInterval: 0.8 }] },
    { id: 'o11', label: '마지막 강하 — 마을 뒤', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 75 }, spawnPointId: 'podNW', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 18 }, who: '하나', text: '잠깐, 연합 주파수에 이상한 신호가 섞였어요. 숫자예요. 다음 포격 좌표가… 미리 와요!', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 24 }, who: '오텔', text: '…방위대 통신관. 이것은 제 말이 아니라 숫자입니다. 받아 적으십시오.' },
    { id: 'r3', trigger: { type: 'time', at: 60 }, who: '관제', text: '흘러 들어온 좌표 덕분에 포격 예고가 길어졌습니다. 그래도 붉은 원을 보면 바로 흩어지십시오.' },
    { id: 'r4', trigger: { type: 'time', at: 150 }, who: '벡스', text: '포드가 마을 뒤에도 떨어져요! 앞만 보면 안 됩니다!', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 3 }, who: '관제', text: '포드를 부르는 유도 비컨이 동쪽 언덕에 있습니다. 빼앗으면 마지막 강하는 눈을 감고 떨어집니다.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, who: '세베린', text: '오텔, 자네 목소리가 들리는군. 규정 제12조를 잊었나.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 9 }, who: '오텔', text: '잊지 않았습니다, 총독님. 제1조를 먼저 기억했을 뿐입니다.' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '함대 궤도가 바뀌었어요. 이번엔 고리가 아니라… 마을 위예요!' },
      { who: '관제', text: '총독파의 보복입니다. 강하 포드가 마을 둘레에 떨어집니다. 마을엔 요람호 사람 412명이 있습니다.' },
      { who: '벡스', text: '412명. 한 명도 못 내줍니다.' },
      { who: '룩', text: '탑 하나 부쉈다고 마을에 포탄을 붓다니. 본국 계산법은 참 단순하군요.' },
    ],
    outro: [
      { who: '관제', text: '마지막 강하대 격퇴. 마을 피해는 가볍습니다. 사상자 없음.' },
      { who: '하나', text: '412명 모두 무사해요! 다들 방공호에서 나와서 손을 흔들어요!' },
      { who: '오텔', text: '방위대 통신관. 저는 규정을 어겼습니다. 이제 총독파가 저를 찾을 겁니다.' },
      { who: '룩', text: '규정을 지키다 쫓기는 사람이 생겼군요. 이번엔 우리가 길을 빌려줄 차례인가요.' },
      { who: '관제', text: '10장 첫 작전 완료. 오텔 감찰관이 구조를 요청했습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bOdBase', type: 'baseHpAbove', ratio: 0.6, label: '마을 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bOdRadar', type: 'holdPoints', pointIds: ['beacon', 'relic_radar'], label: '유도 비컨과 궤도 레이더를 동시에 쥐기', reward: { commanderExp: 190, frontierData: 30 } },
    { id: 'bOdKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 200, frontierData: 32 } },
  ],
  rewards: {
    commanderExp: 2650,
    frontierData: 390,
    firstClearBonus: { commanderExp: 1300, frontierData: 240 },
  },
};

export default mission;
