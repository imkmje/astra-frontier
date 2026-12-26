import type { MissionDef } from '../../engine/types';

/**
 * 4장 마지막 작전 (4.13.1): 20분 남짓 걸리는 대형 작전. 여러 단계 + 중간 보급.
 * 열 분출구 둘 확보 → 1차 굴착 버티기 → 얼음 선반 확보 → 2차 굴착 버티기 → 떠오른 「모라」 처치.
 */
const mission: MissionDef = {
  id: 'abyssRise',
  name: '심연에서 올라오는 것',
  chapter: 4,
  /** (4.21.1) 뒤 장일수록 어렵게: 연구 없이 봇 승률 60~85%, 연구를 다 하면 거의 이김 */
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '알집 밑의 길은 빙해 바닥까지 이어진다. 열 분출구를 잡아 얼음을 녹이고, 굴착기로 바닥을 뚫어 허기 무리의 주인을 끌어올려라. 긴 작전이다. 굴착은 두 번에 나눠 하고, 중간에 보급선이 들어온다. 마지막에 올라오는 것은 때릴수록 살아난다. 먹이(유충)부터 끊어라.',
  order: 13,
  recommendedLevel: 10,
  startResources: { alloy: 380, ether: 140 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3000,
    height: 1800,
    terrain: {
      contourSeed: 6633,
      biome: 'ice',
      blockers: [
        [{ x: 950, y: 250 }, { x: 1130, y: 230 }, { x: 1160, y: 520 }, { x: 980, y: 540 }],
        [{ x: 950, y: 1280 }, { x: 1130, y: 1260 }, { x: 1160, y: 1560 }, { x: 980, y: 1580 }],
        [{ x: 2050, y: 380 }, { x: 2220, y: 360 }, { x: 2240, y: 620 }, { x: 2070, y: 640 }],
        [{ x: 2050, y: 1180 }, { x: 2220, y: 1160 }, { x: 2240, y: 1420 }, { x: 2070, y: 1440 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 900 }, radius: 100, label: '심연 굴착 기지', hp: 6000, turret: { damage: 36, cooldown: 0.8, range: 260 } },
      { id: 'relic_extractor', kind: 'relic', relic: 'extractor', pos: { x: 1750, y: 260 }, radius: 75, label: '고대 에테르 추출기', captureTime: 12 },
      { id: 'ventN', kind: 'relay', post: 'vent', pos: { x: 1400, y: 420 }, radius: 85, label: '북쪽 열 분출구', captureTime: 14,
        garrison: [{ unitId: 'en_maw', count: 1 }, { unitId: 'en_siphon', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'ventS', kind: 'relay', post: 'vent', pos: { x: 1400, y: 1380 }, radius: 85, label: '남쪽 열 분출구', captureTime: 14,
        garrison: [{ unitId: 'en_maw', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'shelf', kind: 'relay', post: 'outpost', pos: { x: 2150, y: 900 }, radius: 95, label: '얼음 선반', captureTime: 18,
        garrison: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 2 }, { unitId: 'en_siphon', count: 3 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '얼음 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1380 }, radius: 60, label: '언 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1500, y: 900 }, radius: 60, label: '빙해 중앙 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2500, y: 300 }, radius: 60, label: '심연 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'holeC', kind: 'spawn', pos: { x: 1900, y: 900 }, radius: 50, direction: 'east' },
      { id: 'spE', kind: 'spawn', pos: { x: 2940, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2800, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2800, y: 1720 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'ventN', label: '북쪽 열 분출구 확보' },
    { id: 'capS', type: 'capture', pointId: 'ventS', label: '남쪽 열 분출구 확보' },
    { id: 'drill1', type: 'holdOut', duration: 360, label: '1차 굴착: 얼음을 녹이는 동안 버티기' },
    { id: 'capShelf', type: 'capture', pointId: 'shelf', label: '얼음 선반 확보' },
    { id: 'drill2', type: 'holdOut', duration: 300, label: '2차 굴착: 바닥까지 뚫는 동안 버티기' },
    { id: 'boss', type: 'intercept', waveIds: ['z12'], maxLeaks: 99, label: '심연의 어미 「모라」 처치' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '심연 굴착 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 300, ether: 80, label: '1차 보급선' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'drill1', delay: 3 }, alloy: 400, ether: 120, label: '2차 보급선' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'drill2', delay: 2 }, alloy: 400, ether: 150, label: '결전 보급선' },
  ],
  waves: [
    // 1단계: 분출구 확보
    { id: 'z01', label: '얼음 밑 유충', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'z02', label: '아가리 사냥조', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 15 }, spawnPointId: 'spNE', targetPointId: 'ventN', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 2 }, { unitId: 'en_siphon', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    // 2단계: 1차 굴착 (6분)
    { id: 'z03', label: '굴착 소리에 깬 무리', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 30 }, spawnPointId: 'holeC', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'z04', label: '촉수 행렬', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 110 }, spawnPointId: 'spSE', targetPointId: 'ventS', warningLead: 18,
      groups: [{ unitId: 'en_siphon', count: 4, spawnInterval: 0.8 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'z05', label: '알집 군주 행차', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 200 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'z06', label: '북쪽 굶주린 떼', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 290 }, spawnPointId: 'spNE', targetPointId: 'ventN', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    // 3단계: 얼음 선반
    { id: 'z07', label: '선반을 지키는 무리', trigger: { type: 'afterObjective', objectiveId: 'drill1', delay: 40 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    // 4단계: 2차 굴착 (5분)
    { id: 'z08', label: '바닥이 흔들린다', trigger: { type: 'afterObjective', objectiveId: 'capShelf', delay: 20 }, spawnPointId: 'holeC', targetPointId: 'shelf', warningLead: 14,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 14, spawnInterval: 0.3 }] },
    { id: 'z09', label: '양쪽 협공', trigger: { type: 'afterObjective', objectiveId: 'capShelf', delay: 110 }, spawnPointId: 'spNE', targetPointId: 'shelf', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }] },
    { id: 'z10', label: '협공 남쪽', trigger: { type: 'afterObjective', objectiveId: 'capShelf', delay: 115 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'z11', label: '마지막 굶주림', trigger: { type: 'afterObjective', objectiveId: 'capShelf', delay: 220 }, spawnPointId: 'spE', targetPointId: 'shelf', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 2, spawnInterval: 3 }, { unitId: 'en_siphon', count: 4, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    // 5단계: 보스
    { id: 'z12', label: '심연의 어미 「모라」', trigger: { type: 'afterObjective', objectiveId: 'drill2', delay: 12 }, spawnPointId: 'holeC', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_abyss', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'z13', label: '어미를 따르는 무리', trigger: { type: 'afterObjective', objectiveId: 'drill2', delay: 70 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '긴 작전입니다. 분출구 둘, 굴착 두 번, 그리고 바닥에서 올라올 무언가. 병력을 아껴 쓰십시오. 중간에 보급선이 옵니다.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '벡스', text: '분출구 둘 다 잡았습니다. 굴착 시작! 6분 동안 소리가 바다 전체에 울릴 겁니다.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'drill1', delay: 6 }, who: '하나', text: '1차 굴착 끝! 동쪽 얼음 선반까지 밀고 나가야 바닥에 닿아요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capShelf', delay: 2 }, who: '룩', text: '선반 확보. 2차 굴착입니다. 이번엔 양쪽에서 옵니다. 진형을 둘로 나누세요.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'drill2', delay: 4 }, who: '하나', text: '바닥이… 뚫렸어요. 아주 큰 열이 올라와요. 이거, 살아 있어요!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'drill2', delay: 20 }, who: '룩', text: '저 덩치가 유충을 먹고 회복합니다! 유충부터 쓸고, 어미에게 한꺼번에 쏟아부으세요.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '빙해 바닥에서 큰 열 신호 하나. 허기 무리의 주인으로 보입니다.' },
      { who: '룩', text: '파수대는 이걸 가두려고 천 년을 버텼군요. 우리가 문을 열었으니, 우리가 닫아야죠.' },
      { who: '하나', text: '바닥까지 뚫으려면 시간이 오래 걸려요. 20분쯤… 버텨 주실 수 있죠?' },
    ],
    outro: [
      { who: '하나', text: '모라가 가라앉았어요. 바다가… 다시 조용해졌어요. 진짜 침묵이에요.' },
      { who: '관제', text: '4장 작전 완료. 침묵의 빙해를 확보했습니다. 그런데 모라가 가라앉기 전, 신호 하나를 하늘로 쏘아 올렸습니다.' },
      { who: '룩', text: '하늘로요? …다음엔 위를 봐야겠군요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bAbyssFast', type: 'finishWithin', seconds: 1380, label: '23분 안에 승리', reward: { commanderExp: 220, frontierData: 35 } },
    { id: 'bAbyssBase', type: 'baseHpAbove', ratio: 0.6, label: '굴착 기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bAbyssNodes', type: 'holdPoints', pointIds: ['alloyW', 'etherW', 'alloyC', 'etherE'], label: '광맥·에테르 4곳 동시 확보', reward: { commanderExp: 150, frontierData: 25 } },
  ],
  rewards: {
    commanderExp: 1800,
    frontierData: 260,
    firstClearBonus: { commanderExp: 900, frontierData: 160 },
  },
};

export default mission;
