import type { MissionDef } from '../../engine/types';

/**
 * 13장 첫 작전 (페이즈 3 「땅 밑」): 흔들리는 밤. 한밤중 잠깬터 마을 밑에서 땅이 울린다.
 * 마을 둘레 곳곳이 무너지고(무너지는 굴 처음 등장, MissionDef.collapses) 그 구멍에서 미친 심층 무리가 솟는다(fromCollapse 웨이브).
 * 버티기 → 동쪽 진원 갱도 입구 쥐기(쥐면 마을 둘레 붕괴가 멈춘다) → 마지막 땅울림 버티기.
 * 오드라가 처음으로 방위대에 말을 건다. 앞 작전: 12장 「갈림길」(theFork).
 */
const mission: MissionDef = {
  id: 'quakeNight',
  name: '흔들리는 밤',
  chapter: 13,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.05, damage: 0.03 },
  briefing:
    '한밤중, 잠깬터 마을 밑에서 땅이 운다. 마을 둘레 곳곳이 무너지고, 그 구멍에서 핏빛으로 번들거리는 심층 무리가 기어 나온다. 먼저 마을을 지키며 버티고, 진동의 중심인 동쪽 옛 갱도 입구를 쥐어라.',
  notes: [
    '땅에 붉은 원이 깜빡이면 몇 초 뒤 그 자리가 무너진다. 적이든 우리든 휩쓸리니 원 밖으로 빠져라.',
    '갱도 입구를 쥐면 모르간이 버팀대를 박아 마을 둘레의 붕괴를 멈춘다.',
  ],
  order: 42,
  recommendedLevel: 17,
  startResources: { alloy: 490, ether: 185 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1313,
      biome: 'steppe',
      blockers: [
        [{ x: 1250, y: 260 }, { x: 1420, y: 240 }, { x: 1440, y: 520 }, { x: 1270, y: 540 }],
        [{ x: 1250, y: 1260 }, { x: 1420, y: 1240 }, { x: 1440, y: 1520 }, { x: 1270, y: 1540 }],
        [{ x: 1950, y: 620 }, { x: 2090, y: 600 }, { x: 2110, y: 760 }, { x: 1970, y: 780 }],
        [{ x: 1950, y: 1040 }, { x: 2090, y: 1020 }, { x: 2110, y: 1180 }, { x: 1970, y: 1200 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 300, y: 900 }, radius: 100, label: '잠깬터 마을', hp: 7400, turret: { damage: 44, cooldown: 0.8, range: 270 } },
      { id: 'shaft', kind: 'relay', post: 'tunnel', pos: { x: 2400, y: 900 }, radius: 90, label: '진원 갱도 입구', captureTime: 18,
        garrison: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_worm', count: 8 }, { unitId: 'cd_spitter', count: 3 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 640, y: 420 }, radius: 60, label: '마을 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 640, y: 1400 }, radius: 60, label: '우물가 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 1500 }, radius: 60, label: '갈라진 밭 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1650, y: 300 }, radius: 60, label: '방앗간 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '갈라진 동쪽 들판' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 90 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1710 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1000, y: 60 }, radius: 50, direction: 'north' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'hold1', type: 'holdOut', duration: 210, label: '마을 둘레가 무너지는 동안 버티기' },
    { id: 'seal', type: 'capture', pointId: 'shaft', label: '진원 갱도 입구 쥐기' },
    { id: 'hold2', type: 'holdOut', duration: 120, label: '마지막 땅울림 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '잠깬터 마을을 지켜라' },
  ],
  // 마을 둘레가 무너진다. 갱도 입구를 쥐면(seal) 멈추고, 그 뒤로는 들판 한가운데가 몇 번 더 무너진다
  collapses: [
    { id: 'qcN', pos: { x: 780, y: 620 }, radius: 110, warn: 3, damage: 150, blockFor: 10, at: 35, every: 55, spread: 120, until: 'seal', spawnWave: 'qh1' },
    { id: 'qcS', pos: { x: 780, y: 1180 }, radius: 110, warn: 3, damage: 150, blockFor: 10, at: 62, every: 55, spread: 120, until: 'seal', spawnWave: 'qh2' },
    { id: 'qcC', pos: { x: 1150, y: 900 }, radius: 120, warn: 3, damage: 160, blockFor: 12, at: 95, every: 60, spread: 170, until: 'seal', spawnWave: 'qh3' },
    { id: 'qcLast', pos: { x: 1300, y: 900 }, radius: 120, warn: 3, damage: 160, blockFor: 10, after: 'seal', at: 15, every: 38, spread: 380, spawnWave: 'qh4' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 150 }, alloy: 340, ether: 120, label: '마을 창고 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 3 }, alloy: 420, ether: 150, label: '모르간의 버팀대 수레' },
  ],
  waves: [
    // 구멍에서 솟는 무리 (무너질 때마다)
    { id: 'qh1', label: '북쪽 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 5 }, { unitId: 'cd_jaw', count: 1 }] },
    { id: 'qh2', label: '남쪽 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 3 }, { unitId: 'cd_spitter', count: 2 }] },
    { id: 'qh3', label: '마을 앞 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 0,
      groups: [{ unitId: 'cd_jaw', count: 3 }, { unitId: 'cd_thrower', count: 2 }] },
    { id: 'qh4', label: '들판 구멍의 무리', trigger: { type: 'time', at: 0 }, fromCollapse: true, spawnPointId: 'spE', targetPointId: 'shaft', warningLead: 0,
      groups: [{ unitId: 'cd_worm', count: 5 }, { unitId: 'cd_digger', count: 1 }] },
    // 들판을 건너오는 무리
    { id: 'q01', label: '핏빛 굴벌레 떼', trigger: { type: 'time', at: 30 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'q02', label: '북쪽 송곳턱', trigger: { type: 'time', at: 85 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 15, tactic: 'flank',
      groups: [{ unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_thrower', count: 3, spawnInterval: 0.8 }] },
    { id: 'q03', label: '알집을 진 무리', trigger: { type: 'time', at: 140 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_eggsac', count: 1 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
    { id: 'q04', label: '한데 모인 무리', trigger: { type: 'time', at: 200 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_spitter', count: 3, spawnInterval: 0.8 }, { unitId: 'cd_trapper', count: 1 }] },
    { id: 'q05', label: '북쪽 언덕의 촉수 유생', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 45 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'cd_tendril', count: 4, spawnInterval: 0.3 }, { unitId: 'cd_worm', count: 4, spawnInterval: 0.3 }] },
    { id: 'q06', label: '갱도를 되찾으려는 무리', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 10 }, spawnPointId: 'spE', targetPointId: 'shaft', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.4 }, { unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }] },
    { id: 'q07', label: '굴착 거수', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 50 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'cd_digger', count: 2, spawnInterval: 1.5 }, { unitId: 'cd_spitter', count: 4, spawnInterval: 0.8 }] },
    { id: 'q08', label: '마지막 무리', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 100 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_jaw', count: 5, spawnInterval: 0.4 }, { unitId: 'cd_worm', count: 6, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '관제', text: '진동이 커집니다. 마을 둘레 땅이 갈라지고 있습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 12 }, who: '오드라', text: '아프다. 아래가. …도와라.' },
    { id: 'r3', trigger: { type: 'time', at: 18 }, who: '관제', text: '방금 그 목소리는 심층족 오드라입니다. 진원지가 마을 바로 밑입니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'time', at: 70 }, who: '셀린', text: '구멍에서 나온 아이들, 심층족이에요. 그런데 눈빛이 핏빛이에요. 아파서 미쳐 버린 거예요.' },
    { id: 'r5', trigger: { type: 'time', at: 130 }, who: '로건', text: '마을 사람들은 광장으로 모았다. 붉은 원 근처엔 아무도 못 가게 하마.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 2 }, who: '관제', text: '진동의 중심을 찾았습니다. 동쪽 옛 갱도 입구입니다. 입구를 쥐면 모르간이 버팀대를 박을 수 있습니다.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'hold1', delay: 40 }, who: '모르간', text: '버팀대는 수레에 다 실어 놨어요. 입구만 비워 주면 금방 박아요.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 2 }, who: '모르간', text: '박았어요! 마을 둘레는 이제 안 무너져요. 그런데 아래서 뭐가 계속 긁어요.', tone: 'warn' },
    { id: 'r9', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 30 }, who: '오드라', text: '…고맙다. 그러나. 아직이다.' },
    { id: 'r10', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 70 }, who: '룩', text: '구멍 하나 막으니까 들판이 통째로 우네요. 이 행성은 쉬는 날이 없어요.' },
    // 페이즈 3 천인: 하늘 성소는 내려오지 않고 지켜보기만 한다 (흰 빛 하나). 15장에 한 번 말하고, 16장 끝에 물러간다
    { id: 'r11', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 88 }, who: '관제', text: '궤도 쪽에 이상한 반사가 잡힙니다. 마을 위 아주 높은 곳에 흰 빛 하나가 멈춰 있습니다.' },
    { id: 'r12', trigger: { type: 'afterObjective', objectiveId: 'seal', delay: 102 }, who: '하나', text: '엑스마키나 씨가 그러는데, 천인들의 하늘 성소래요. 땅이 울리니까 내려다보는 거래요. 내려오지는 않는대요.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '새벽 두 시. 잠깬터 마을 밑에서 진동이 잡힙니다. 지진이 아닙니다. 무언가 땅을 파고 있습니다.' },
      { who: '하나', text: '마을 사람들이 다 깼어요. 우물물이 붉게 흐려졌대요!' },
      { who: '벡스', text: '땅 밑에서 오는 놈들이면, 땅 위에서 맞아 주면 되죠.' },
      { who: '로건', text: '집 밖으로 나온 사람부터 챙기마. 무너지는 자리는 꼭 알려 다오.' },
    ],
    outro: [
      { who: '관제', text: '진동이 가라앉았습니다. 무너진 집이 세 채, 다친 사람은 없습니다.' },
      { who: '로건', text: '아이 하나가 구멍 가장자리에서 이걸 주워 왔어. 검붉은 뿌리 조각이다.' },
      { who: '셀린', text: '살아 있어요. 손바닥 위에서 꿈틀거려요. 이건 심층족 것이 아니에요.' },
      { who: '오드라', text: '뿌리. 먹는다. 우리를. …아래에서.' },
      { who: '관제', text: '13장 첫 작전 완료. 마을 북쪽에 심층족의 굴 입구 둘이 새로 드러났습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bQnFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 240, frontierData: 38 } },
    { id: 'bQnBase', type: 'baseHpAbove', ratio: 0.6, label: '마을 내구도 60% 이상 지키며 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bQnKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 220, frontierData: 36 } },
  ],
  rewards: {
    commanderExp: 2950,
    frontierData: 480,
    firstClearBonus: { commanderExp: 1600, frontierData: 300 },
  },
};

export default mission;
