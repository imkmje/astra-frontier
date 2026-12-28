import type { MissionDef } from '../../engine/types';

/**
 * 11장 첫 작전 (좌표 7): 일곱째 닻. 하늘문 고리를 붙잡는 일곱 닻 가운데 가장 약한 일곱째.
 * 연합이 닻 둘레에 굴착기를 세워 닻을 파고 있다. 굴착 지점 셋을 빼앗고, 굴착이 멈춘 닻을 지킨다.
 * 닻 둘레 땅에서 처음으로 굶주림의 촉수가 새어 나온다 — 우리도, 연합도 가리지 않고 친다(삼파전, MissionDef.hungerSeep).
 * 앞 작전: 10장 「총독의 열쇠」(governorsKey). 작전은 order 순서대로 이어지므로 따로 잠금을 걸지 않는다.
 */
const mission: MissionDef = {
  id: 'seventhAnchor',
  name: '일곱째 닻',
  chapter: 11,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.7, damage: 0.45 },
  briefing:
    '좌표 7은 하늘문 고리를 붙잡는 일곱 닻 가운데 일곱째, 봉인이 가장 약한 곳이다. 연합이 닻 둘레에 굴착기를 세웠다. 굴착 지점 셋을 빼앗아 굴착을 멈추고, 그다음 닻을 지켜라.',
  notes: [
    '닻 둘레 땅이 갈라지면 붉은 원에서 굶주림의 촉수가 솟는다. 원을 피하라.',
    '촉수는 우리와 연합을 가리지 않는다. 연합이 원 안에 있으면 내버려 두어라.',
  ],
  order: 36,
  recommendedLevel: 15,
  startResources: { alloy: 460, ether: 170 },
  baseAlloyPerSecond: 7,
  hungerSeep: { center: 'anchor', range: 1150, start: 75, interval: 17, radius: 95, damage: 170, enemyMul: 2.5 },
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1171,
      biome: 'ash',
      blockers: [
        [{ x: 1280, y: 560 }, { x: 1440, y: 540 }, { x: 1460, y: 820 }, { x: 1300, y: 840 }],
        [{ x: 1280, y: 980 }, { x: 1440, y: 960 }, { x: 1460, y: 1260 }, { x: 1300, y: 1280 }],
        [{ x: 2150, y: 300 }, { x: 2310, y: 280 }, { x: 2330, y: 600 }, { x: 2170, y: 620 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 고리 전초', hp: 6600, turret: { damage: 40, cooldown: 0.8, range: 260 } },
      { id: 'drillN', kind: 'relay', post: 'drill', pos: { x: 1000, y: 380 }, radius: 85, label: '북쪽 굴착 지점', captureTime: 18,
        garrison: [{ unitId: 'un_drill', count: 1 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_rifle', count: 8 }] },
      { id: 'drillS', kind: 'relay', post: 'drill', pos: { x: 1000, y: 1420 }, radius: 85, label: '남쪽 굴착 지점', captureTime: 18,
        garrison: [{ unitId: 'un_drill', count: 1 }, { unitId: 'un_howitzer', count: 2 }, { unitId: 'un_rifle', count: 6 }] },
      { id: 'drillE', kind: 'relay', post: 'drill', pos: { x: 1900, y: 900 }, radius: 90, label: '닻 앞 굴착 지점', captureTime: 22,
        garrison: [{ unitId: 'un_drill', count: 2 }, { unitId: 'un_walker', count: 2 }, { unitId: 'ug_guard', count: 6 }] },
      { id: 'anchor', kind: 'waypoint', pos: { x: 2450, y: 900 }, radius: 110, label: '일곱째 닻' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '전초 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 600, y: 1400 }, radius: 60, label: '고리 그늘 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 1500 }, radius: 60, label: '갈라진 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2650, y: 300 }, radius: 60, label: '닻 위 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'rift', kind: 'spawn', pos: { x: 2620, y: 1250 }, radius: 60, direction: 'east', label: '닻 밑 틈' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spSW', kind: 'spawn', pos: { x: 500, y: 1740 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'drillN', label: '북쪽 굴착 지점 빼앗기' },
    { id: 'capS', type: 'capture', pointId: 'drillS', label: '남쪽 굴착 지점 빼앗기' },
    { id: 'capE', type: 'capture', pointId: 'drillE', label: '닻 앞 굴착 지점 빼앗기' },
    { id: 'hold', type: 'holdOut', duration: 260, label: '굴착이 멈춘 닻을 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 고리 전초를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 340, ether: 120, label: '잠깬터 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 3 }, alloy: 440, ether: 160, label: '오텔 부대가 빼돌린 연합 보급' },
  ],
  waves: [
    { id: 'a01', label: '굴착 경비대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_walker', count: 1 }] },
    { id: 'a02', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 20 }, spawnPointId: 'spNE', targetPointId: 'drillN', warningLead: 15, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 4, spawnInterval: 0.4 }] },
    { id: 'h01', label: '틈에서 기어 나온 유충', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 45 }, spawnPointId: 'rift', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 10, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 1 }] },
    { id: 'a03', label: '남쪽 포병', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 20 }, spawnPointId: 'spSE', targetPointId: 'drillS', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }] },
    { id: 'a04', label: '전초 뒤 친위대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 70 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'ug_shield', count: 2, spawnInterval: 1 }] },
    { id: 'h02', label: '닻에서 쏟아지는 굶주림', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 12 }, spawnPointId: 'rift', targetPointId: 'drillE', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 2, spawnInterval: 0.8 }] },
    { id: 'a05', label: '굴착 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 45 }, spawnPointId: 'spE', targetPointId: 'drillE', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_rifle', count: 10, spawnInterval: 0.4 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }] },
    { id: 'h03', label: '아귀의 손', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 90 }, spawnPointId: 'rift', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'a06', label: '양 날개 공격기', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 125 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 6, spawnInterval: 0.8 }] },
    { id: 'h04', label: '마지막 굶주림', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 155 }, spawnPointId: 'rift', targetPointId: 'drillE', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'a07', label: '친위대 선발대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 185 }, spawnPointId: 'spE', targetPointId: 'drillE', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'ug_shield', count: 3, spawnInterval: 1 }, { unitId: 'ug_guard', count: 8, spawnInterval: 0.4 }, { unitId: 'ug_lancer', count: 2, spawnInterval: 1.5 }] },
    { id: 'h05', label: '전초를 노리는 촉수 무리', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 200 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'a08', label: '마지막 굴착 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 235 }, spawnPointId: 'spNE', targetPointId: 'drillE', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '좌표 7 도착. 연합 굴착기 넷이 닻 둘레를 파고 있습니다. 닻의 봉인 수치가 계속 떨어집니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 3 }, who: '모르간', text: '굴착기 멈췄어요. 날이 닻 쪽으로 비스듬히 박혀 있네요. 흡입관 도면이랑 똑같은 각도예요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 47 }, who: '하나', text: '닻 밑에서 뭔가 올라와요! 이 신호… 7장에서 들었던 거예요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 3 }, who: '오텔', text: '오텔입니다. 남은 굴착기는 닻 바로 앞의 둘입니다. 규정상 저는 이제 반역자이니, 정보는 정확히 드리겠습니다.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 3 }, who: '관제', text: '굴착 지점 셋 확보. 굴착이 멈췄습니다. 닻이 식는 동안 지키십시오.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 60 }, who: '룩', text: '연합 병사가 촉수에 끌려가는 걸 보고 박수 칠 줄 알았는데. 생각보다 기분이 나쁘네요.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 120 }, who: '세베린', text: '닻을 멈춰 세웠군. 잘했네. 하지만 열쇠는 아직 내 손에 있어. 조금만 기다리게.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '좌표 7. 하늘문 고리를 붙잡는 일곱 닻 가운데 일곱째입니다. 봉인이 가장 약한 곳입니다.' },
      { who: '하나', text: '남은 열쇠 하나가 여기 있대요. 세베린 총독이 이 닻부터 열려는 거예요!' },
      { who: '벡스', text: '굴착기부터 꺼 버리죠. 남의 집 기둥을 파는 놈들은 손부터 묶어야 돼요.' },
      { who: '룩', text: '그리고 땅 밑에서 뭐가 올라오면, 그건 누구 편인지 따질 필요도 없겠죠.' },
    ],
    outro: [
      { who: '관제', text: '굴착 중지 확인. 닻의 봉인 수치가 더 떨어지지 않습니다.' },
      { who: '셀린', text: '촉수가 땅 밑으로 물러갔어요. 그런데 닻이… 아직 떨려요. 아픈 아이처럼.' },
      { who: '하나', text: '연합 무전이 시끄러워요. 「친위대 강하」, 「본국 직속」… 처음 듣는 호출 부호예요.' },
      { who: '관제', text: '11장 첫 작전 완료. 본국 친위대가 좌표 7로 내려옵니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bSaFast', type: 'finishWithin', seconds: 960, label: '16분 안에 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bSaHold', type: 'holdPoints', pointIds: ['drillN', 'drillS', 'drillE'], label: '굴착 지점 셋을 동시에 쥐기', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bSaKills', type: 'kills', count: 110, label: '적 110기 처치', reward: { commanderExp: 200, frontierData: 32 } },
  ],
  rewards: {
    commanderExp: 2500,
    frontierData: 400,
    firstClearBonus: { commanderExp: 1250, frontierData: 230 },
  },
};

export default mission;
