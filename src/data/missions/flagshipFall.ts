import type { MissionDef } from '../../engine/types';

/**
 * 12장 둘째 작전: 기함 강하. 하늘문 바로 아래 내려앉은 연합 기함 「세베린호」.
 * 기함 둘레의 포대 진지 둘과 방벽을 부수고(파괴), 기함 갑판 입구를 쥔 뒤(점령), 갑판 문이 열리는 동안 버틴다(버티기).
 * 기함 포대가 살아 있는 동안 포격이 떨어진다(orbitalStrike, 관측병). 연합 병사 일부가 무기를 내려놓는다(대사).
 */
const mission: MissionDef = {
  id: 'flagshipFall',
  name: '기함 강하',
  chapter: 12,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.55, damage: 0.35 },
  briefing:
    '기함 「세베린호」가 하늘문 바로 아래에 내려앉았다. 기함을 지키는 포대 진지 둘과 방벽을 부숴라. 그다음 기함 갑판 입구를 쥐고, 모르간 공병대가 갑판 문을 여는 동안 버텨라.',
  notes: [
    '기함 포대가 붉은 원을 떨어뜨린다. 흩어져라.',
    '관측병을 잡으면 포격이 뜸해지고, 버려진 궤도 레이더를 쥐면 예고가 길어진다.',
  ],
  order: 40,
  recommendedLevel: 17,
  startResources: { alloy: 500, ether: 190 },
  baseAlloyPerSecond: 7,
  orbitalStrike: { start: 50, interval: 30, radius: 95, damage: 170, spotterUnitId: 'un_spotter', spotterMul: 0.6 },
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1272,
      biome: 'canyon',
      blockers: [
        [{ x: 950, y: 700 }, { x: 1120, y: 680 }, { x: 1140, y: 900 }, { x: 970, y: 920 }],
        [{ x: 1900, y: 380 }, { x: 2060, y: 360 }, { x: 2080, y: 640 }, { x: 1920, y: 660 }],
        [{ x: 1900, y: 1160 }, { x: 2060, y: 1140 }, { x: 2080, y: 1420 }, { x: 1920, y: 1440 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 전진 기지', hp: 7600, turret: { damage: 46, cooldown: 0.8, range: 280 } },
      { id: 'gunN', kind: 'core', look: 'battery', pos: { x: 1500, y: 380 }, radius: 90, label: '북쪽 포대 진지', hp: 5600,
        garrison: [{ unitId: 'un_deckBattery', count: 2 }, { unitId: 'ug_shield', count: 1 }, { unitId: 'ug_guard', count: 6 }, { unitId: 'un_spotter', count: 1 }] },
      { id: 'gunS', kind: 'core', look: 'battery', pos: { x: 1500, y: 1420 }, radius: 90, label: '남쪽 포대 진지', hp: 5600,
        garrison: [{ unitId: 'un_deckBattery', count: 2 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_rifle', count: 6 }, { unitId: 'un_spotter', count: 1 }] },
      { id: 'wall', kind: 'core', look: 'generator', pos: { x: 2300, y: 900 }, radius: 100, label: '기함 방벽', hp: 6500,
        garrison: [{ unitId: 'un_deckBattery', count: 1 }, { unitId: 'ug_lancer', count: 1 }, { unitId: 'ug_shield', count: 3 }, { unitId: 'ug_guard', count: 6 }] },
      { id: 'deck', kind: 'relay', post: 'gate', pos: { x: 2750, y: 900 }, radius: 95, label: '기함 갑판 입구', captureTime: 22,
        garrison: [{ unitId: 'ug_shield', count: 2 }, { unitId: 'ug_guard', count: 6 }] },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 850, y: 1480 }, radius: 75, label: '버려진 궤도 레이더', captureTime: 12 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 380 }, radius: 60, label: '협곡 어귀 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1250 }, radius: 60, label: '기지 옆 에테르', captureTime: 6, etherPerSecond: 1.5 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1600, y: 900 }, radius: 60, label: '추락 잔해 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2650, y: 300 }, radius: 60, label: '문그늘 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '기함 격납고' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spSW', kind: 'spawn', pos: { x: 500, y: 1740 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'killN', type: 'destroy', pointId: 'gunN', label: '북쪽 포대 진지 부수기' },
    { id: 'killS', type: 'destroy', pointId: 'gunS', label: '남쪽 포대 진지 부수기' },
    { id: 'killW', type: 'destroy', pointId: 'wall', label: '기함 방벽 부수기' },
    { id: 'capDeck', type: 'capture', pointId: 'deck', label: '기함 갑판 입구 쥐기' },
    { id: 'open', type: 'holdOut', duration: 130, label: '갑판 문을 여는 동안 버티기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 전진 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 5 }, alloy: 380, ether: 130, label: '정원에서 보낸 결정 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'killW', delay: 3 }, alloy: 460, ether: 160, label: '오텔 부대 보급' },
  ],
  waves: [
    { id: 'f01', label: '격납고 경비대', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f02', label: '포대 수리반 호위', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 20 }, spawnPointId: 'spSE', targetPointId: 'gunS', warningLead: 16,
      groups: [{ unitId: 'ug_guard', count: 4, spawnInterval: 0.4 }, { unitId: 'ug_shield', count: 1 }] },
    { id: 'f03', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 70 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    { id: 'f04', label: '기지 뒤 분대', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 30 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'ug_guard', count: 5, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f05', label: '방벽 증원', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 70 }, spawnPointId: 'spE', targetPointId: 'wall', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'ug_lancer', count: 1 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }] },
    { id: 'f06', label: '갑판 수비대', trigger: { type: 'afterObjective', objectiveId: 'killW', delay: 25 }, spawnPointId: 'spNE', targetPointId: 'deck', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'ug_shield', count: 2, spawnInterval: 1 }, { unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }, { unitId: 'ug_guard', count: 4, spawnInterval: 0.4 }] },
    { id: 'f07', label: '갑판 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capDeck', delay: 15 }, spawnPointId: 'spE', targetPointId: 'deck', warningLead: 14, tactic: 'muster',
      groups: [{ unitId: 'ug_lancer', count: 1 }, { unitId: 'ug_shield', count: 1 }, { unitId: 'ug_guard', count: 5, spawnInterval: 0.4 }, { unitId: 'un_spotter', count: 1 }] },
    { id: 'f08', label: '기함에서 새어 나온 굶주림', trigger: { type: 'afterObjective', objectiveId: 'capDeck', delay: 60 }, spawnPointId: 'spSE', targetPointId: 'deck', warningLead: 16,
      groups: [{ unitId: 'en_maw', count: 1 }, { unitId: 'en_siphon', count: 2, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'f09', label: '기지 뒤 강하대', trigger: { type: 'afterObjective', objectiveId: 'capDeck', delay: 95 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '기함 「세베린호」 착지 확인. 전장 길이 400미터. 포대 진지 둘과 방벽이 갑판을 둘러쌉니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'killN', delay: 3 }, who: '벡스', text: '포대 하나 끝! 저 배, 땅에 내리니까 그냥 커다란 표적이네요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'killS', delay: 3 }, who: '오텔', text: '남쪽 포대 병사들이 무기를 내려놓았습니다. 규정상 항복한 병사는 보호 대상입니다. 로건 대장께 인계하겠습니다.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'killW', delay: 3 }, who: '모르간', text: '방벽 뚫렸어요! 갑판 문은 제가 엽니다. 이 배, 제가 박은 기초 기둥이랑 같은 강철이에요. 약한 데를 알아요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capDeck', delay: 3 }, who: '관제', text: '갑판 입구 확보. 모르간 공병대가 문을 엽니다. 버티십시오.', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capDeck', delay: 62 }, who: '하나', text: '기함 안에서 굶주림이 새어 나와요! 세베린 총독이 벌써 개문 기관을 돌리고 있나 봐요!', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'capDeck', delay: 100 }, who: '세베린', text: '갑판까지 왔군. 손님을 맞을 준비는 못 했네. 문 앞에서 보세.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '기함 「세베린호」가 하늘문 아래에 내려앉았습니다. 갑판 위로 개문 기관을 끌어올리고 있습니다.' },
      { who: '오텔', text: '기함 승무원은 사백 명입니다. 그중 절반은 이 작전이 무엇인지 모릅니다. 가능하면… 살려 주십시오.' },
      { who: '룩', text: '배를 부수면서 사람은 살리라. 오늘도 쉬운 일은 없군요.' },
      { who: '모르간', text: '포대 둘, 방벽 하나만 치우면 갑판 문은 제가 엽니다. 연합 강철은 결이 있어요.' },
    ],
    outro: [
      { who: '관제', text: '갑판 문 개방. 기함 내부로 들어가는 길이 열렸습니다.' },
      { who: '오텔', text: '연합 병사 백여 명이 무기를 내려놓았습니다. 대부분 집에 가고 싶어 합니다. 저도 그렇습니다.' },
      { who: '하나', text: '갑판 끝에 개문 기관이 보여요. 문 바로 밑이에요. 촉수가… 기관을 감고 있어요.' },
      { who: '세베린', text: '여기까지 왔으니 마지막까지 와 보게. 본국은 굶고 있네. 나는 멈출 수 없어.' },
      { who: '관제', text: '12장 둘째 작전 완료. 마지막 작전, 갈림길.' },
    ],
  },
  bonusObjectives: [
    { id: 'bFfFast', type: 'finishWithin', seconds: 960, label: '16분 안에 승리', reward: { commanderExp: 240, frontierData: 40 } },
    { id: 'bFfRadar', type: 'holdPoints', pointIds: ['deck', 'relic_radar'], label: '갑판 입구와 궤도 레이더를 동시에 쥐기', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bFfKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 220, frontierData: 37 } },
  ],
  rewards: {
    commanderExp: 2800,
    frontierData: 430,
    firstClearBonus: { commanderExp: 1500, frontierData: 280 },
  },
};

export default mission;
