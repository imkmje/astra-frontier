import type { MissionDef } from '../../engine/types';

/**
 * 12장 마지막 작전 · 페이즈 2 최종전: 갈림길. 세베린이 하늘문 바로 아래에서 문을 연다. 모두가 막아선다.
 * 고리 발치 진지를 쥔 뒤 보스 연전 3단계:
 *  ① 기함 「세베린호」 주포 — 움직이지 않는 거대한 포대 (방어막·장거리 포격·병사 내려보내기)
 *  ② 개문 기관 — 굶주림의 촉수가 감긴 문 여는 장치 (촉수를 끝없이 올려 보낸다)
 *  ③ 강화 기갑 「총독」 — 굶주림이 붙은 세베린의 기갑 (흡혈·허기 유충)
 * 문 아래 땅에서는 촉수가 솟고(hungerSeep), 오텔의 부대가 두 차례 합류한다(reinforcements).
 * 처음 깨면 페이즈 2 결말(data/lore/ending.ts PHASE2_ENDING_MISSION)이 열린다.
 */
const mission: MissionDef = {
  id: 'theFork',
  name: '갈림길',
  chapter: 12,
  enemyBoost: { hp: 0.75, damage: 0.5 },
  briefing:
    '세베린이 하늘문 바로 아래에서 문을 연다. 먼저 고리 발치 진지를 쥐어라. 그다음 셋을 차례로 쓰러뜨린다. 기함 「세베린호」의 주포, 굶주림의 촉수가 감긴 개문 기관, 그리고 세베린이 직접 모는 강화 기갑 「총독」이다. 오텔의 부대가 함께 싸운다.',
  notes: [
    '문 아래 땅에서는 붉은 원마다 촉수가 솟는다.',
    '기지가 무너지면 끝이다.',
  ],
  order: 41,
  recommendedLevel: 17,
  startResources: { alloy: 520, ether: 200 },
  baseAlloyPerSecond: 7,
  hungerSeep: { center: 'gateFoot', range: 1300, start: 120, interval: 16, radius: 100, damage: 150, enemyMul: 2.5 },
  reinforcements: [
    { id: 'otel1', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 8 }, spawnPointId: 'otelCamp', targetPointId: 'ringFoot', label: '오텔의 연합 부대',
      groups: [{ unitId: 'un_rifle', count: 6 }, { unitId: 'un_walker', count: 1 }, { unitId: 'un_howitzer', count: 2 }],
      who: '오텔', text: '제3중대, 마지막 명령을 받으러 왔습니다. 이번엔 우리가 정한 명령입니다.' },
    { id: 'otel2', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 330 }, spawnPointId: 'otelCamp', targetPointId: 'ringFoot', label: '무기를 내려놓았다가 다시 든 기함 승무원들',
      groups: [{ unitId: 'un_rifle', count: 6 }, { unitId: 'un_walker', count: 2 }],
      who: '오텔', text: '기함 승무원들입니다. 자기 배가 무엇을 하려는지 보고 돌아섰습니다.' },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1273,
      biome: 'ash',
      blockers: [
        [{ x: 900, y: 320 }, { x: 1070, y: 300 }, { x: 1090, y: 600 }, { x: 920, y: 620 }],
        [{ x: 900, y: 1200 }, { x: 1070, y: 1180 }, { x: 1090, y: 1480 }, { x: 920, y: 1500 }],
        [{ x: 2000, y: 760 }, { x: 2160, y: 740 }, { x: 2180, y: 960 }, { x: 2020, y: 980 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 최전선 기지', hp: 8600, turret: { damage: 50, cooldown: 0.8, range: 280 } },
      { id: 'otelCamp', kind: 'waypoint', pos: { x: 560, y: 1500 }, radius: 60, label: '오텔 부대 야영지' },
      { id: 'ringFoot', kind: 'relay', post: 'outpost', pos: { x: 1450, y: 900 }, radius: 95, label: '고리 발치 진지', captureTime: 18,
        garrison: [{ unitId: 'hg_tentacle', count: 1 }, { unitId: 'ug_shield', count: 2 }, { unitId: 'ug_guard', count: 8 }] },
      { id: 'flagDeck', kind: 'waypoint', pos: { x: 2550, y: 480 }, radius: 120, label: '기함 「세베린호」 주포 갑판' },
      { id: 'gateFoot', kind: 'waypoint', pos: { x: 2650, y: 1200 }, radius: 120, label: '하늘문 아래 개문 기관' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 600, y: 420 }, radius: 60, label: '재 덮인 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 1000, y: 900 }, radius: 60, label: '기지 앞 에테르', captureTime: 6, etherPerSecond: 1.6 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1700, y: 1500 }, radius: 60, label: '문그늘 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1750, y: 300 }, radius: 60, label: '고리 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '하늘문' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 80 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
      { id: 'spNW', kind: 'spawn', pos: { x: 500, y: 60 }, radius: 50, direction: 'northWest' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'cap', type: 'capture', pointId: 'ringFoot', label: '고리 발치 진지 쥐기' },
    {
      id: 'fork', type: 'bossRush', label: '문을 여는 셋 쓰러뜨리기', targetPointId: 'ringFoot',
      stages: [
        { unitId: 'un_flagship', label: '기함 「세베린호」 주포', spawnAt: 'flagDeck', intermission: 25, escorts: [{ unitId: 'un_deckBattery', count: 2 }, { unitId: 'ug_guard', count: 6 }] },
        { unitId: 'un_gateEngine', label: '개문 기관', spawnAt: 'gateFoot', intermission: 35, escorts: [{ unitId: 'hg_tentacle', count: 2 }, { unitId: 'en_leech', count: 8 }] },
        { unitId: 'un_governor', label: '강화 기갑 「총독」', spawnAt: 'gateFoot', intermission: 35, escorts: [{ unitId: 'en_maw', count: 2 }, { unitId: 'ug_guard', count: 4 }] },
      ],
    },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 최전선 기지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 4 }, alloy: 420, ether: 150, label: '잠깬터 마지막 보급' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 240 }, alloy: 460, ether: 170, label: '정원에서 보낸 결정 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 480 }, alloy: 520, ether: 190, label: '결전 보급' },
  ],
  waves: [
    { id: 'x01', label: '친위대 잔존 병력', trigger: { type: 'time', at: 50 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }, { unitId: 'ug_shield', count: 1 }] },
    { id: 'x02', label: '문에서 기어 나온 유충', trigger: { type: 'time', at: 120 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_leech', count: 12, spawnInterval: 0.3 }, { unitId: 'en_maw', count: 1 }] },
    { id: 'x03', label: '북쪽 공격기', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 60 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'un_gunship', count: 4, spawnInterval: 0.8 }] },
    { id: 'x04', label: '아가리 무리', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 150 }, spawnPointId: 'spSE', targetPointId: 'ringFoot', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_maw', count: 2, spawnInterval: 1.5 }, { unitId: 'en_siphon', count: 2, spawnInterval: 0.8 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'x05', label: '총독파 기갑', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 250 }, spawnPointId: 'spNE', targetPointId: 'ringFoot', warningLead: 18,
      groups: [{ unitId: 'ug_lancer', count: 2, spawnInterval: 1.5 }, { unitId: 'ug_guard', count: 6, spawnInterval: 0.4 }] },
    { id: 'x06', label: '아귀의 손', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 350 }, spawnPointId: 'spSE', targetPointId: 'ringFoot', warningLead: 18, tactic: 'weakest',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'x07', label: '기지 뒤 굶주림', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 460 }, spawnPointId: 'spNW', targetPointId: 'playerBase', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_leech', count: 8, spawnInterval: 0.3 }] },
    { id: 'x08', label: '마지막 손들', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 580 }, spawnPointId: 'spE', targetPointId: 'ringFoot', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_voice', count: 2, spawnInterval: 1 }, { unitId: 'en_leech', count: 10, spawnInterval: 0.3 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '하늘문 개방률 12퍼센트. 계속 오릅니다. 마지막 작전입니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 115 }, who: '셀린', text: '문 아래 땅이 울어요. 굶주림이 바로 밑에 있어요. 붉은 원을 조심해요!', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 3 }, who: '하나', text: '진지 확보! 기함 주포가 이쪽을 돌아봐요. 엄청 커요!', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 30 }, who: '세베린', text: '자네들과 싸우고 싶지 않았네. 정말이야. 하지만 본국의 아이들도 누군가의 아이들이야.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 200 }, who: '모르간', text: '개문 기관 도면은 제가 외워요. 촉수만 걷어 내면 저건 그냥 커다란 기계예요.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 420 }, who: '룩', text: '빵을 구하러 문을 열면, 문 너머의 배고픈 것도 빵을 구하러 나온다. 우리가 몇 장 동안 배운 거죠.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'cap', delay: 520 }, who: '세베린', text: '…이건 내가 아니네. 갑옷 안에 무언가가… 배가 고프다고 하네. 나를 멈춰 주게.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '세베린 총독이 하늘문 바로 아래에서 개문 기관을 돌립니다. 문이 열리고 있습니다.' },
      { who: '세베린', text: '잠깐이면 되네. 에테르를 퍼 올리고, 바로 닫을 거야. 본국은 그 잠깐을 이십 년 기다렸어.' },
      { who: '하나', text: '이레 선장님도 그렇게 생각했대요. 첫 균열은 잠깐이었다고요!' },
      { who: '오텔', text: '총독님, 규정 제1조는 개척민 보호입니다. 이 행성의 개척민에는 저 문 아래 사는 사람들도 들어갑니다.' },
      { who: '관제', text: '모든 부대, 출격. 이번에도 아무도 사라지지 않습니다.' },
    ],
    outro: [
      { who: '관제', text: '개문 기관 정지. 하늘문 개방률… 0퍼센트. 문이 다시 닫혔습니다.' },
      { who: '세베린', text: '…졌군. 아니, 멈춰 준 거지. 고맙네.' },
      { who: '오텔', text: '총독님은 살아 계십니다. 규정에 따라 구금합니다. 그리고 규정에 따라 치료합니다.' },
      { who: '하나', text: '마을 광맥 수치가… 올라가요! 흡입관이 다 멈췄어요!' },
      { who: '관제', text: '12장 작전 완료. 페이즈 2 「귀환선」 끝. 모두, 수고하셨습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bTfFast', type: 'finishWithin', seconds: 1080, label: '18분 안에 승리', reward: { commanderExp: 260, frontierData: 44 } },
    { id: 'bTfBase', type: 'baseHpAbove', ratio: 0.5, label: '기지 내구도 50% 이상 지키며 승리', reward: { commanderExp: 220, frontierData: 36 } },
    { id: 'bTfKills', type: 'kills', count: 55, label: '적 55기 처치', reward: { commanderExp: 240, frontierData: 40 } },
  ],
  rewards: {
    commanderExp: 2900,
    frontierData: 470,
    firstClearBonus: { commanderExp: 1600, frontierData: 300 },
  },
};

export default mission;
