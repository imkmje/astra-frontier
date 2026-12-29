import type { MissionDef } from '../../engine/types';

/**
 * 10장 둘째 작전 (5.10): 오텔의 선택. 포격 좌표를 흘린 오텔과 그를 따르는 연합 부대가 총독파에게 쫓긴다.
 * 총독파 포위선을 뚫으면 오텔 부대가 내 병력으로 합류하고(웨이브 allied), 함께 북쪽 고원 착륙장으로 철수한다(철수).
 * 철수 도중 추격대 한 분대가 총구를 돌려 진짜로 우리 편이 된다(작전 도중 편이 바뀌는 연출).
 * 오텔: "규정 제1조는 '개척민을 보호한다'입니다. 제12조보다 앞에 있죠."
 */
const mission: MissionDef = {
  id: 'otelsChoice',
  name: '오텔의 선택',
  chapter: 10,
  markedWaveGap: 45,
  enemyBoost: { hp: 0.75, damage: 0.48 },
  briefing:
    '오텔 감찰관이 마을에 포격 좌표를 흘려 준 일이 드러났다. 오텔과 그를 따르는 연합 병사들이 계곡 안쪽에서 총독파에게 포위됐다. 포위선을 뚫고 부상자를 추스를 때까지 지킨 뒤, 오텔 부대와 함께 북동쪽 고원 착륙장으로 빠져나가라.',
  notes: [
    '포위가 풀리면 오텔 부대가 내 병력으로 합류한다.',
    '착륙장(푸른 원)에 잠시 머문 병력은 수송선에 올라 전장을 떠난다. 큰 병력은 2~4기로 센다.',
    '철수에는 시간제한이 있고, 총독파 추격대가 착륙장으로 몰려온다.',
  ],
  order: 34,
  recommendedLevel: 15,
  startResources: { alloy: 460, ether: 170 },
  baseAlloyPerSecond: 7,
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1111,
      biome: 'canyon',
      blockers: [
        [{ x: 900, y: 560 }, { x: 1080, y: 540 }, { x: 1100, y: 800 }, { x: 920, y: 820 }],
        [{ x: 2150, y: 380 }, { x: 2320, y: 360 }, { x: 2340, y: 620 }, { x: 2170, y: 640 }],
        [{ x: 2150, y: 1180 }, { x: 2320, y: 1160 }, { x: 2340, y: 1420 }, { x: 2170, y: 1440 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 계곡 기지', hp: 6600, turret: { damage: 38, cooldown: 0.8, range: 260 } },
      { id: 'cordon', kind: 'relay', post: 'outpost', pos: { x: 1500, y: 900 }, radius: 95, label: '총독파 포위선', captureTime: 16,
        garrison: [{ unitId: 'un_shield', count: 4 }, { unitId: 'un_rifle', count: 8 }, { unitId: 'un_walker', count: 2 }, { unitId: 'un_howitzer', count: 1 }] },
      { id: 'otelCamp', kind: 'waypoint', pos: { x: 1900, y: 900 }, radius: 60, label: '오텔 부대' },
      { id: 'defect', kind: 'waypoint', pos: { x: 2450, y: 1550 }, radius: 50, label: '추격대 한 분대' },
      { id: 'lz', kind: 'waypoint', pos: { x: 2800, y: 280 }, radius: 40, label: '북동쪽 고원 착륙장' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 400 }, radius: 60, label: '계곡 입구 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1420 }, radius: 60, label: '계곡 기지 에테르', captureTime: 6, etherPerSecond: 1.4 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1400, y: 1500 }, radius: 60, label: '협곡 바닥 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 2650, y: 1100 }, radius: 60, label: '계곡 안쪽 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1500, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spSW', kind: 'spawn', pos: { x: 120, y: 1720 }, radius: 50, direction: 'southWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap', type: 'capture', pointId: 'cordon', label: '총독파 포위선 뚫기' },
    { id: 'regroup', type: 'holdOut', duration: 130, label: '오텔 부대가 부상자를 추스르는 동안 포위선 지키기' },
    { id: 'out', type: 'escape', label: '오텔 부대와 함께 북동쪽 착륙장으로 빠져나가기', zone: { pos: { x: 2800, y: 280 }, radius: 140 }, timeLimit: 210, need: 34, hero: true },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 계곡 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 150 }, alloy: 320, ether: 110, label: '계곡 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, alloy: 380, ether: 130, label: '포위선 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 2 }, alloy: 700, ether: 200, label: '철수 엄호 보급' },
  ],
  waves: [
    { id: 'x01', label: '총독파 순찰대', trigger: { type: 'time', at: 45 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }] },
    { id: 'x02', label: '포위선 증원', trigger: { type: 'time', at: 100 }, spawnPointId: 'spE', targetPointId: 'cordon', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'x03', label: '기지를 노리는 공격기', trigger: { type: 'time', at: 160 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    // 포위가 풀리면: 오텔 부대가 합류해 포위선 곁에 선다
    { id: 'otel', label: '오텔 부대', allied: true, trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 2 }, spawnPointId: 'otelCamp', targetPointId: 'cordon', warningLead: 0,
      groups: [{ unitId: 'ot_walker', count: 2, spawnInterval: 0.8 }, { unitId: 'ot_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'x04', label: '포위선을 되찾으려는 추격대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 12 }, spawnPointId: 'spE', targetPointId: 'cordon', warningLead: 12, tactic: 'muster',
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'x05', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 45 }, spawnPointId: 'spN', targetPointId: 'cordon', warningLead: 14, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 5, spawnInterval: 0.8 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }] },
    { id: 'x06', label: '빈 기지를 노리는 분대', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 70 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 16, tactic: 'weakest',
      groups: [{ unitId: 'un_shield', count: 3, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'x06b', label: '포위선 재공격', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 100 }, spawnPointId: 'spSE', targetPointId: 'cordon', warningLead: 16,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_howitzer', count: 1 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    // 철수: 추격대가 착륙장으로 몰리고, 그 가운데 한 분대가 총구를 돌린다
    { id: 'x07', label: '총독파 추격대', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 5 }, spawnPointId: 'spNE', targetPointId: 'lz', warningLead: 10,
      groups: [{ unitId: 'un_walker', count: 2, spawnInterval: 1.5 }, { unitId: 'un_shield', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'x08', label: '추격 공격기', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 30 }, spawnPointId: 'spE', targetPointId: 'lz', warningLead: 12, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 6, spawnInterval: 0.8 }] },
    { id: 'x09', label: '총독파 추격대 남쪽 분대', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 40 }, spawnPointId: 'spSE', targetPointId: 'lz', warningLead: 12,
      groups: [{ unitId: 'un_walker', count: 1 }, { unitId: 'un_shield', count: 2, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 8, spawnInterval: 0.4 }] },
    { id: 'turn', label: '총구를 돌린 추격대', allied: true, trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 55 }, spawnPointId: 'defect', targetPointId: 'lz', warningLead: 0,
      groups: [{ unitId: 'ot_walker', count: 1 }, { unitId: 'ot_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'x10', label: '총독파 본대', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 85 }, spawnPointId: 'spNE', targetPointId: 'lz', warningLead: 14,
      groups: [{ unitId: 'un_walker', count: 3, spawnInterval: 1.5 }, { unitId: 'un_howitzer', count: 2, spawnInterval: 1.2 }, { unitId: 'un_shield', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
    { id: 'x11', label: '기지 뒤 공격기', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 60 }, spawnPointId: 'spSW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }, { unitId: 'un_rifle', count: 6, spawnInterval: 0.4 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '세베린', text: '오텔을 돕지 말게. 그는 명령을 어겼네. 자네들까지 그럴 필요는 없어.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 60 }, who: '오텔', text: '탄약이 반쯤 남았습니다. 규정상 버틸 수 있는 시간은… 계산하지 않겠습니다.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, who: '오텔', text: '포위가 풀렸습니다. 제 부대는 지금부터 방위대의 지휘를 따릅니다. 부상자를 추스를 시간만 주십시오.' },
    { id: 'r3b', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 2 }, who: '하나', text: '북동쪽 고원에 수송선을 내렸어요! 오텔 부대랑 같이 그리로 오세요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 30 }, who: '벡스', text: '감찰관 나리, 총은 쏠 줄 아쇼? …오, 꽤 쏘네.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 53 }, who: '하나', text: '남동쪽 추격대 한 분대가 멈췄어요! 총구를… 총독파 쪽으로 돌렸어요!', tone: 'warn' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 59 }, who: '오텔', text: '규정 제1조는 「개척민을 보호한다」입니다. 제12조보다 앞에 있죠. 따라오십시오, 여러분.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'regroup', delay: 87 }, who: '관제', text: '총독파 본대가 착륙장으로 몰립니다. 마지막 한 명까지 태우십시오.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '오텔 감찰관 신호예요! 계곡 안쪽에 갇혔대요. 따르는 병사가 열 명 남짓이래요.' },
      { who: '오텔', text: '방위대에 정식으로 요청합니다. 제 부대를 탈출 지점까지 호위해 주십시오. …보답할 규정은 없습니다.' },
      { who: '룩', text: '규정 없이 부탁하는 오텔이라니. 오늘은 기록해 둘 만한 날이군요.' },
      { who: '관제', text: '총독파 포위선을 뚫고 오텔 부대와 합류한 뒤, 북동쪽 고원 착륙장으로 함께 철수합니다.' },
    ],
    outro: [
      { who: '관제', text: '철수 완료. 오텔 감찰관과 연합 병사들이 방위대 쪽으로 넘어왔습니다.' },
      { who: '오텔', text: '고맙습니다. 그리고 알려 드릴 것이 있습니다. 총독님이 「개문 열쇠」를 꺼냈습니다.' },
      { who: '하나', text: '개문 열쇠요? 문을 여는… 열쇠요?' },
      { who: '오텔', text: '고리의 닻을 여는 암호 장치입니다. 총독님은 그것을 지휘 수송선에 싣고 좌표 7로 갑니다. 오늘 밤에.' },
      { who: '룩', text: '연합이 둘로 갈렸군요. 문을 열려는 쪽과, 우리 쪽으로.' },
      { who: '관제', text: '10장 둘째 작전 완료. 총독의 지휘 수송선을 막습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bOcFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 210, frontierData: 34 } },
    { id: 'bOcBase', type: 'baseHpAbove', ratio: 0.6, label: '계곡 기지 내구도 60% 아래로 떨어뜨리지 않기', reward: { commanderExp: 190, frontierData: 30 } },
    { id: 'bOcKills', type: 'kills', count: 80, label: '적 80기 처치', reward: { commanderExp: 200, frontierData: 32 } },
  ],
  rewards: {
    commanderExp: 2700,
    frontierData: 400,
    firstClearBonus: { commanderExp: 1300, frontierData: 250 },
  },
};

export default mission;
