import type { MissionDef } from '../../engine/types';

/**
 * 11장 마지막 작전: 틈. 세베린이 남은 열쇠로 일곱째 닻을 반쯤 연다. 굶주림이 쏟아지고 연합 병사도 잡아먹힌다.
 * 닻 둘레 개문 기관 셋을 부숴 틈을 좁히고(파괴), 틈이 닫히는 동안 버틴다(버티기).
 * 오텔의 연합 부대가 지원군으로 합류해 함께 싸운다(MissionDef.reinforcements). 촉수는 여전히 편을 가리지 않는다(hungerSeep).
 * 결말: 세베린이 기함을 끌고 하늘문 바로 아래로 내려간다.
 */
const mission: MissionDef = {
  id: 'theRift',
  name: '틈',
  chapter: 11,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.72, damage: 0.45 },
  briefing:
    '세베린이 남은 열쇠로 일곱째 닻을 반쯤 열었다. 틈에서 굶주림이 쏟아진다. 닻 둘레의 개문 기관 셋을 부숴 틈을 좁히고, 틈이 다 닫힐 때까지 버텨라. 오텔이 자기 부대를 이끌고 합류한다 — 그들은 네 지휘를 받는다. 붉은 원에서는 여전히 촉수가 솟는다. 우리 편도, 연합 편도 가리지 않는다.',
  order: 38,
  recommendedLevel: 16,
  startResources: { alloy: 480, ether: 180 },
  baseAlloyPerSecond: 7,
  hungerSeep: { center: 'anchor', range: 1400, start: 55, interval: 15, radius: 100, damage: 180, enemyMul: 2.5 },
  reinforcements: [
    { id: 'otel1', trigger: { type: 'time', at: 35 }, spawnPointId: 'otelCamp', targetPointId: 'eng1', label: '오텔의 연합 부대',
      groups: [{ unitId: 'un_rifle', count: 6 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_howitzer', count: 1 }],
      who: '오텔', text: '제3중대, 방위대 지휘에 따릅니다. 규정 제1조, 개척민 보호. 지금이 그때입니다.' },
    { id: 'otel2', trigger: { type: 'afterObjective', objectiveId: 'kill2', delay: 6 }, spawnPointId: 'otelCamp', targetPointId: 'eng3', label: '오텔을 따라온 연합 병사들',
      groups: [{ unitId: 'un_rifle', count: 6 }, { unitId: 'un_walker', count: 1 }],
      who: '오텔', text: '촉수에 동료를 잃은 병사들이 무기를 들고 넘어왔습니다. 받아 주십시오.' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1173,
      biome: 'ash',
      blockers: [
        [{ x: 850, y: 760 }, { x: 1020, y: 740 }, { x: 1040, y: 1060 }, { x: 870, y: 1080 }],
        [{ x: 1750, y: 300 }, { x: 1910, y: 280 }, { x: 1930, y: 600 }, { x: 1770, y: 620 }],
        [{ x: 1750, y: 1200 }, { x: 1910, y: 1180 }, { x: 1930, y: 1500 }, { x: 1770, y: 1520 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 고리 전초', hp: 8400, turret: { damage: 50, cooldown: 0.8, range: 270 } },
      { id: 'otelCamp', kind: 'waypoint', pos: { x: 520, y: 1500 }, radius: 60, label: '오텔 부대 야영지' },
      { id: 'eng1', kind: 'core', look: 'engine', pos: { x: 1350, y: 420 }, radius: 90, label: '북쪽 개문 기관', hp: 6000,
        garrison: [{ unitId: 'hg_tentacle', count: 2 }, { unitId: 'un_rifle', count: 6 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'eng2', kind: 'core', look: 'engine', pos: { x: 1350, y: 1380 }, radius: 90, label: '남쪽 개문 기관', hp: 6000,
        garrison: [{ unitId: 'hg_tentacle', count: 2 }, { unitId: 'un_walker', count: 1 }, { unitId: 'en_maw', count: 1 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'eng3', kind: 'core', look: 'engine', pos: { x: 2300, y: 900 }, radius: 100, label: '닻 앞 개문 기관', hp: 8500,
        garrison: [{ unitId: 'hg_tentacle', count: 3 }, { unitId: 'en_grasp', count: 1 }, { unitId: 'ug_guard', count: 6 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'anchor', kind: 'waypoint', pos: { x: 2700, y: 900 }, radius: 110, label: '반쯤 열린 일곱째 닻' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 380 }, radius: 60, label: '전초 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 980, y: 1500 }, radius: 60, label: '야영지 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 900 }, radius: 60, label: '닻 그림자 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2600, y: 1500 }, radius: 60, label: '틈새 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'rift', kind: 'spawn', pos: { x: 2900, y: 900 }, radius: 70, direction: 'east', label: '닻의 틈' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spNW', kind: 'spawn', pos: { x: 500, y: 60 }, radius: 50, direction: 'northWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'kill1', type: 'destroy', pointId: 'eng1', label: '북쪽 개문 기관 부수기' },
    { id: 'kill2', type: 'destroy', pointId: 'eng2', label: '남쪽 개문 기관 부수기' },
    { id: 'kill3', type: 'destroy', pointId: 'eng3', label: '닻 앞 개문 기관 부수기' },
    { id: 'close', type: 'holdOut', duration: 240, label: '틈이 닫히는 동안 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 고리 전초를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'kill1', delay: 5 }, alloy: 360, ether: 120, label: '잠깬터 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 3 }, alloy: 480, ether: 170, label: '오텔 부대 보급 창고' },
  ],
  waves: [
    { id: 'r01', label: '틈에서 쏟아진 유충', trigger: { type: 'time', at: 45 }, spawnPointId: 'rift', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 1 }] },
    { id: 'r02', label: '총독파 저지대', trigger: { type: 'afterObjective', objectiveId: 'kill1', delay: 20 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'un_gunship', count: 3, spawnInterval: 0.8 }] },
    { id: 'r03', label: '아가리 무리', trigger: { type: 'afterObjective', objectiveId: 'kill1', delay: 60 }, spawnPointId: 'rift', targetPointId: 'eng2', warningLead: 16,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 2, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'r04', label: '전초 뒤 손', trigger: { type: 'afterObjective', objectiveId: 'kill2', delay: 30 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'r05', label: '총독파 포병', trigger: { type: 'afterObjective', objectiveId: 'kill2', delay: 60 }, spawnPointId: 'spSE', targetPointId: 'eng3', warningLead: 18,
      groups: [{ unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'ug_shield', count: 2, spawnInterval: 1 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }] },
    { id: 'r06', label: '틈이 토해 낸 무리', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 12 }, spawnPointId: 'rift', targetPointId: 'playerBase', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'r07', label: '북쪽 날개', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 55 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 5, spawnInterval: 0.8 }, { unitId: 'ug_guard', count: 4, spawnInterval: 0.4 }] },
    { id: 'r08', label: '목소리들', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 100 }, spawnPointId: 'rift', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_voice', count: 3, spawnInterval: 1 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'r09', label: '마지막 손들', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 150 }, spawnPointId: 'rift', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'r10', label: '총독파 마지막 저지대', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 190 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'ug_lancer', count: 2, spawnInterval: 1.5 }, { unitId: 'ug_shield', count: 2, spawnInterval: 1 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }] },
    { id: 'r11', label: '개문 기관 호위대', trigger: { type: 'afterObjective', objectiveId: 'kill1', delay: 100 }, spawnPointId: 'spSE', targetPointId: 'eng2', warningLead: 18,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '일곱째 닻 개방률 40퍼센트. 개문 기관 셋이 닻을 벌리고 있습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 50 }, who: '하나', text: '연합 병사들 비명이 무전에 섞여요… 촉수가 저 사람들도 끌고 가요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'kill1', delay: 3 }, who: '모르간', text: '기관 하나 꺼졌어요. 닻이 조금 오므라들었어요. 도면대로라면 셋 다 꺼야 틈이 닫혀요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'kill2', delay: 3 }, who: '벡스', text: '오텔네 애들, 생각보다 잘 싸우네요. 어제까지 우리 쏘던 놈들인데.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 3 }, who: '관제', text: '개문 기관 셋 모두 정지. 틈이 닫히기 시작합니다. 닫힐 때까지 버티십시오.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 80 }, who: '세베린', text: '오텔, 자네까지 그쪽인가. …괜찮네. 닻이 아니라도 문은 하나뿐이니까.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'kill3', delay: 140 }, who: '셀린', text: '틈 너머에서 우는 소리가 들려요. 배고파서 우는 소리예요. 아이들이 무서워해요.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '세베린 총독이 남은 열쇠로 일곱째 닻을 반쯤 열었습니다. 굶주림이 새어 나옵니다.' },
      { who: '오텔', text: '오텔입니다. 제 부대는 이제 총독의 명령을 받지 않습니다. 방위대의 지휘를 받겠습니다.' },
      { who: '룩', text: '어제의 적이 오늘의 지원군이라. 이 행성에선 그게 전통인가 봐요.' },
      { who: '하나', text: '기관 셋만 끄면 틈이 닫혀요. 오텔 씨 부대랑 같이 가요!' },
    ],
    outro: [
      { who: '관제', text: '일곱째 닻 개방률 0퍼센트. 틈이 닫혔습니다.' },
      { who: '오텔', text: '제 부대 서른둘 가운데 스물넷이 돌아왔습니다. 규정에 없는 숫자입니다. …고맙습니다.' },
      { who: '하나', text: '잠깐만요. 연합 기함이… 움직여요. 궤도에서 내려오고 있어요. 하늘문 바로 아래로요!' },
      { who: '세베린', text: '닻을 하나씩 여는 건 너무 느렸네. 이제 문 앞에서 직접 열겠네. 자네들 마을 위를 지나가야 해서 미안하네.' },
      { who: '관제', text: '11장 작전 완료. 기함 「세베린호」가 하늘문 아래로 강하합니다. 강하 궤적이 잠깬터 위를 지납니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bRfFast', type: 'finishWithin', seconds: 960, label: '16분 안에 승리', reward: { commanderExp: 230, frontierData: 38 } },
    { id: 'bRfBase', type: 'baseHpAbove', ratio: 0.6, label: '전초 내구도 60% 이상 지키며 승리', reward: { commanderExp: 200, frontierData: 32 } },
    { id: 'bRfKills', type: 'kills', count: 100, label: '적 100기 처치', reward: { commanderExp: 220, frontierData: 35 } },
  ],
  rewards: {
    commanderExp: 2650,
    frontierData: 440,
    firstClearBonus: { commanderExp: 1400, frontierData: 260 },
  },
};

export default mission;
