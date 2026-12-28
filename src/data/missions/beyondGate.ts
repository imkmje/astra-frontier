import type { MissionDef } from '../../engine/types';

/**
 * 7장 마지막 작전 (4.61): 문 너머. 하늘문 앞 결전.
 * 봉인 기둥 둘을 잡아 봉인을 걸고 → 봉인이 조여드는 동안 버티고 → 문 앞 제단에 마지막 봉인석을 박고 →
 * 문에서 반쯤 빠져나온 「아귀」 본체를 쓰러뜨린다. 아귀는 거의 움직이지 않지만 싸우는 내내 손을 내밀고,
 * 그사이 사방에서 1~6장의 적이 한꺼번에 몰려든다(신호에 끌린 마지막 무리).
 */
const mission: MissionDef = {
  id: 'beyondGate',
  name: '문 너머',
  chapter: 7,
  enemyBoost: { hp: 0.6, damage: 0.4 },
  briefing:
    '하늘문에서 아귀가 반쯤 빠져나왔다. 고리 기둥 둘을 잡아 봉인을 걸고, 봉인이 조여드는 동안 버텨라. 그다음 문 앞 제단에 마지막 봉인석을 박고, 아귀 본체를 쓰러뜨려 문을 영원히 닫는다.',
  notes: [
    '아귀는 거의 움직이지 않지만 멀리까지 내려치고 끊임없이 손을 내민다.',
    '나온 지 3분이 지나면 봉인석에 끌려 체력이 조금씩 줄어든다.',
    '기지가 무너지면 끝이다.',
  ],
  order: 24,
  recommendedLevel: 10,
  startResources: { alloy: 420, ether: 160 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 7272,
      biome: 'ash',
      blockers: [
        [{ x: 950, y: 260 }, { x: 1130, y: 240 }, { x: 1160, y: 540 }, { x: 980, y: 560 }],
        [{ x: 950, y: 1260 }, { x: 1130, y: 1240 }, { x: 1160, y: 1540 }, { x: 980, y: 1560 }],
        [{ x: 2200, y: 340 }, { x: 2360, y: 320 }, { x: 2380, y: 600 }, { x: 2220, y: 620 }],
        [{ x: 2200, y: 1200 }, { x: 2360, y: 1180 }, { x: 2380, y: 1460 }, { x: 2220, y: 1480 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 900 }, radius: 100, label: '연합 전선 본진', hp: 6600, turret: { damage: 38, cooldown: 0.8, range: 260 } },
      { id: 'pillarN', kind: 'relay', post: 'pillar', pos: { x: 1550, y: 420 }, radius: 85, label: '북쪽 봉인 기둥', captureTime: 14,
        garrison: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 2 }, { unitId: 'en_voice', count: 2 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'pillarS', kind: 'relay', post: 'pillar', pos: { x: 1550, y: 1380 }, radius: 85, label: '남쪽 봉인 기둥', captureTime: 14,
        garrison: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_brood', count: 1 }, { unitId: 'en_siphon', count: 2 }, { unitId: 'en_leech', count: 6 }] },
      { id: 'altar', kind: 'relay', post: 'altar', pos: { x: 2450, y: 900 }, radius: 95, label: '문 앞 제단', captureTime: 18,
        garrison: [{ unitId: 'en_grasp', count: 2 }, { unitId: 'en_voice', count: 3 }, { unitId: 'en_maw', count: 2 }, { unitId: 'en_leech', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 420 }, radius: 60, label: '재 덮인 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 620, y: 1380 }, radius: 60, label: '고리 아래 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1650, y: 900 }, radius: 60, label: '문 그림자 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2750, y: 260 }, radius: 60, label: '틈새 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'gate', kind: 'spawn', pos: { x: 3000, y: 900 }, radius: 70, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spNW', kind: 'spawn', pos: { x: 120, y: 80 }, radius: 50, direction: 'northWest' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'pillarN', label: '북쪽 봉인 기둥 확보' },
    { id: 'capS', type: 'capture', pointId: 'pillarS', label: '남쪽 봉인 기둥 확보' },
    { id: 'tighten', type: 'holdOut', duration: 210, label: '봉인이 조여드는 동안 버티기' },
    { id: 'capAltar', type: 'capture', pointId: 'altar', label: '문 앞 제단에 마지막 봉인석 박기' },
    { id: 'boss', type: 'intercept', waveIds: ['g10'], maxLeaks: 99, label: '문 너머의 「아귀」 쓰러뜨리기' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '연합 전선 본진을 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 320, ether: 100, label: '1차 보급선' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'tighten', delay: 3 }, alloy: 420, ether: 140, label: '2차 보급선' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 2 }, alloy: 500, ether: 180, label: '결전 보급선' },
  ],
  waves: [
    { id: 'g01', label: '문에서 기어 나온 무리', trigger: { type: 'time', at: 45 }, spawnPointId: 'gate', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }] },
    { id: 'g02', label: '기둥 탈환대', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 20 }, spawnPointId: 'spNE', targetPointId: 'pillarN', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 6, spawnInterval: 0.3 }] },
    { id: 'g03', label: '신호에 끌린 잔해 군단', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 25 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.5 }] },
    { id: 'g04', label: '정면 굶주림', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 70 }, spawnPointId: 'gate', targetPointId: 'playerBase', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 3, spawnInterval: 1.5 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'g05', label: '기둥을 끊는 목소리', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 120 }, spawnPointId: 'spSE', targetPointId: 'pillarS', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_voice', count: 4, spawnInterval: 1 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }] },
    { id: 'g06', label: '신호에 끌린 군체', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 170 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 20,
      groups: [{ unitId: 'en_mite', count: 12, spawnInterval: 0.3 }, { unitId: 'en_wraith', count: 4, spawnInterval: 0.8 }] },
    { id: 'g07', label: '옆구리 손', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 220 }, spawnPointId: 'spNE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_brood', count: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'g08', label: '제단 수비대', trigger: { type: 'afterObjective', objectiveId: 'tighten', delay: 40 }, spawnPointId: 'gate', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_grasp', count: 2, spawnInterval: 2 }, { unitId: 'en_voice', count: 3, spawnInterval: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }] },
    { id: 'g10', label: '문 너머의 「아귀」', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 12 }, spawnPointId: 'gate', targetPointId: 'altar', warningLead: 15,
      groups: [{ unitId: 'en_agwi', count: 1 }, { unitId: 'en_voice', count: 3, spawnInterval: 1 }] },
    { id: 'g11', label: '마지막 손들', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 95 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_maw', count: 2, spawnInterval: 1.5 }] },
    { id: 'g12', label: '마지막 굶주림', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 110 }, spawnPointId: 'spNE', targetPointId: 'altar', warningLead: 18,
      groups: [{ unitId: 'en_leech', count: 14, spawnInterval: 0.3 }, { unitId: 'en_siphon', count: 3, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '마지막 작전입니다. 기둥 둘, 봉인 3분 반, 제단, 그리고 아귀. 모든 세력이 이 전선에 서 있습니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 2 }, who: '하나', text: '기둥 둘 다 잡았어요! 봉인이 조여들기 시작해요. 3분 반만 버텨 주세요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 27 }, who: '벡스', text: '북서쪽에 잔해 군단이요?! 1장의 그 녀석들까지 신호에 끌려왔어요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 172 }, who: '룩', text: '남서쪽에서 군체 떼. 여섯 장 동안 싸운 것들이 다 한 번씩 인사하러 오는군요.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 3 }, who: '이레', text: '봉인석이 박혔소! 이제 저것을 문 안으로 밀어 넣기만 하면 되오. 이백 년 묵은 숙제를 끝냅시다!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capAltar', delay: 13 }, who: '아귀', text: '…배고프다. 여기, 따뜻한 것이, 이렇게 많은데.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '하늘문에서 아귀가 반쯤 빠져나왔습니다. 몸 전체는 아직 문에 걸려 있습니다. 지금이 유일한 기회입니다.' },
      { who: '이레', text: '선주는 이 문을 닫고 사라졌소. 이번엔 우리가 닫을 차례요. 그리고 이번엔 아무도 사라지지 않소.' },
      { who: '하나', text: '이 행성에 사는 모든 세력이 출격했어요. 위상 종족도, 태양족도, 서리족도, 망령도… 다들 이 문을 지나온 사람들의 후손이래요.' },
      { who: '룩', text: '다 같은 문으로 들어온 사람들이 그 문을 닫으러 간다라. 시로 쓰면 꽤 그럴듯하겠네요.' },
    ],
    outro: [
      { who: '아귀', text: '…닫힌다. 문이… 다시는…' },
      { who: '하나', text: '하늘문이 닫혔어요! 신호가… 신호가 완전히 사라졌어요. 행성 어디에서도 안 잡혀요!' },
      { who: '이레', text: '이백 년 걸렸군. 고맙소. 이번엔 문이 아니라 집을 지읍시다.' },
      { who: '관제', text: '요람이 다시 켜졌습니다. 첫 기록을 남겼습니다. 「새 개척민 명부: 제7개척 방위대, 그리고 이 행성의 모든 이웃.」' },
      { who: '관제', text: '7장 작전 완료. 마지막 봉인이 걸렸습니다. 모두, 수고하셨습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bBgFast', type: 'finishWithin', seconds: 1260, label: '21분 안에 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bBgBase', type: 'baseHpAbove', ratio: 0.5, label: '본진 내구도 50% 이상 지키며 승리', reward: { commanderExp: 180, frontierData: 30 } },
    { id: 'bBgKills', type: 'kills', count: 70, label: '적 70기 처치', reward: { commanderExp: 200, frontierData: 33 } },
  ],
  rewards: {
    commanderExp: 2300,
    frontierData: 340,
    firstClearBonus: { commanderExp: 1300, frontierData: 240 },
  },
};

export default mission;
