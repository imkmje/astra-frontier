import type { MissionDef } from '../../engine/types';

/** 4장 첫 작전: 성소 문 너머 얼어붙은 바다. 쇄빙 신호기 둘을 세우는 동안, 얼음 구멍에서 허기 무리가 올라온다 */
const mission: MissionDef = {
  id: 'frostLanding',
  name: '빙해 상륙',
  chapter: 4,
  /** (4.21.1) 뒤 장일수록 어렵게: 연구 없이 봇 승률 60~85%, 연구를 다 하면 거의 이김 */
  enemyBoost: { hp: 0.4, damage: 0.3 },
  briefing:
    '성소의 문 너머로 긴 굴이 이어지고, 그 끝에 얼어붙은 바다가 있었다. 얼음판 위에 쇄빙 신호기 둘을 세워 후속 부대가 건널 길을 열어라. 얼음 밑에 무언가 있다. 그것들은 때릴수록 살아난다. 한 놈씩 빨리 끊어라.',
  order: 11,
  recommendedLevel: 10,
  startResources: { alloy: 340, ether: 120 },
  baseAlloyPerSecond: 7,
  map: {
    width: 2800,
    height: 1600,
    terrain: {
      contourSeed: 4411,
      biome: 'ice',
      blockers: [
        [{ x: 900, y: 220 }, { x: 1080, y: 200 }, { x: 1110, y: 420 }, { x: 930, y: 450 }],
        [{ x: 900, y: 1150 }, { x: 1080, y: 1130 }, { x: 1110, y: 1370 }, { x: 930, y: 1390 }],
        [{ x: 1900, y: 700 }, { x: 2060, y: 680 }, { x: 2080, y: 900 }, { x: 1920, y: 920 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 240, y: 800 }, radius: 100, label: '굴 어귀 기지', hp: 5200, turret: { damage: 32, cooldown: 0.8, range: 250 } },
      { id: 'relic_radar', kind: 'relic', relic: 'radar', pos: { x: 1000, y: 800 }, radius: 75, label: '궤도 레이더', captureTime: 12 },
      { id: 'breakerN', kind: 'relay', post: 'signal', pos: { x: 1450, y: 450 }, radius: 85, label: '북쪽 쇄빙 신호기', captureTime: 14,
        garrison: [{ unitId: 'en_leech', count: 8 }, { unitId: 'en_siphon', count: 2 }] },
      { id: 'breakerS', kind: 'relay', post: 'signal', pos: { x: 1650, y: 1150 }, radius: 85, label: '남쪽 쇄빙 신호기', captureTime: 16,
        garrison: [{ unitId: 'en_maw', count: 1 }, { unitId: 'en_leech', count: 8 }, { unitId: 'en_siphon', count: 2 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 380 }, radius: 60, label: '얼음 밑 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1220 }, radius: 60, label: '언 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1300, y: 800 }, radius: 60, label: '빙해 중앙 에테르', captureTime: 9, etherPerSecond: 1.8 },
      // 얼음 구멍: 지도 가운데서도 무리가 올라온다
      { id: 'holeC', kind: 'spawn', pos: { x: 1750, y: 800 }, radius: 50, direction: 'east' },
      { id: 'spE', kind: 'spawn', pos: { x: 2740, y: 800 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2600, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2600, y: 1520 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'breakerN', label: '북쪽 쇄빙 신호기 세우기' },
    { id: 'capS', type: 'capture', pointId: 'breakerS', label: '남쪽 쇄빙 신호기 세우기' },
    { id: 'hold', type: 'holdOut', duration: 150, label: '얼음을 깨는 동안 신호기 지키기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '굴 어귀 기지를 지켜라' },
  ],
  waves: [
    { id: 'f01', label: '얼음 밑 유충', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'f02', label: '아가리 사냥조', trigger: { type: 'time', at: 150 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 2 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'f03', label: '신호기 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 20 }, spawnPointId: 'holeC', targetPointId: 'breakerN', warningLead: 16,
      groups: [{ unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'f04', label: '남동 무리', trigger: { type: 'time', at: 280 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 2 }, { unitId: 'en_siphon', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'f05', label: '얼음이 갈라진다', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 8 }, spawnPointId: 'holeC', targetPointId: 'breakerS', warningLead: 14,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 2 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'f06', label: '동쪽 본대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 55 }, spawnPointId: 'spE', targetPointId: 'breakerN', warningLead: 18,
      groups: [{ unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
    { id: 'f07', label: '마지막 허기', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 105 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_brood', count: 1 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '하나', text: '바다가 통째로 얼어 있어요. 그런데 얼음 밑에서… 뭔가 두드리는 소리가 나요.' },
    { id: 'r2', trigger: { type: 'time', at: 50 }, who: '룩', text: '저것들, 물어뜯을 때마다 상처가 아뭅니다! 붙어서 오래 싸우면 끝이 없어요. 한 놈씩 몰아서 빨리 끊으세요.', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 3 }, who: '벡스', text: '촉수 놈한테 맞으면 몸이 식습니다. 느려진다는 뜻이에요. 촉수부터 떨어뜨리세요.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '하나', text: '쇄빙 시작! 바다 한가운데 얼음 구멍이 열렸어요. 거기서 계속 올라옵니다. 2분 반만 버텨 주세요!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '성소의 문 안쪽은 굴이었습니다. 그리고 굴 끝에는… 얼어붙은 바다가 있습니다.' },
      { who: '하나', text: '아르콘이 마지막에 보낸 신호, 문 안쪽으로 갔잖아요. 그 신호에 이 바다 밑의 무언가가 대답하고 있어요.' },
      { who: '룩', text: '파수대가 지키던 게 보물이 아니라 감옥이었다면? …농담이길 바랍니다.' },
      { who: '벡스', text: '얼음 위에 낡은 감시탑이 줄지어 서 있어요. 서리족 문양이에요. 누군가 아주 오래전부터 이 바다 밑을 내려다보고 있었던 거죠.' },
    ],
    outro: [
      { who: '하나', text: '얼음길이 열렸어요. 그 생물들… 우리 체온을 따라왔어요. 따뜻한 쪽으로, 살아 있는 쪽으로.' },
      { who: '관제', text: '그것들을 "허기 무리"라 부르겠습니다. 바다 건너편, 알집이 모인 곳에서 신호가 가장 셉니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bLandFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 150, frontierData: 24 } },
    { id: 'bLandBase', type: 'baseHpAbove', ratio: 0.6, label: '굴 어귀 기지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 120, frontierData: 20 } },
    { id: 'bLandKills', type: 'kills', count: 70, label: '허기 무리 70기 처치', reward: { commanderExp: 140, frontierData: 22 } },
  ],
  rewards: {
    commanderExp: 1000,
    frontierData: 145,
    firstClearBonus: { commanderExp: 540, frontierData: 95 },
  },
};

export default mission;
