import type { MissionDef } from '../../engine/types';

/**
 * 16장 마지막 작전 · 페이즈 3 최종전 (5.11): 뿌리 심장. 선주의 방 아래, 굶주림의 뿌리가 모이는 구덩이.
 * 구덩이 가장자리를 쥔 뒤(점령) 보스 연전 3단계:
 *  ① 뿌리 군락의 핵 (움직이지 않음 · 번짐·마디 내뻗기, cd15_core)
 *  ② 뿌리에 먹힌 굴의 거수 (내리치기·굴벌레, cd15_colossus)
 *  ③ 굶주림의 뿌리 심장 (움직이지 않음 · 맥동·번짐·마디, cd_rootHeart)
 * 구덩이 둘레는 계속 무너지고(collapses), 오드라·크쉬르·우르샤의 무리가 차례로 합류한다(reinforcements).
 * 처음 깨면 페이즈 3 결말(data/lore/ending.ts PHASE3_ENDING_MISSION)이 열린다.
 */
const mission: MissionDef = {
  id: 'rootHeart',
  name: '뿌리 심장',
  chapter: 16,
  enemyBoost: { hp: 0.1, damage: 0.08 },
  briefing:
    '선주의 방 아래, 굶주림의 뿌리가 모두 모이는 구덩이다. 구덩이 가장자리를 쥔 다음 셋을 차례로 끊어라. 뿌리 군락의 핵, 뿌리에 먹힌 굴의 거수, 그리고 굶주림의 뿌리 심장이다. 심층족 셋이 무리를 이끌고 함께 싸운다.',
  notes: [
    '심장은 몇 초마다 크게 부풀었다가 둘레를 친다. 부풀면 원 밖으로 물러났다가 다시 붙어라.',
    '구덩이 둘레는 계속 무너진다.',
    '진지가 무너지면 끝이다.',
  ],
  order: 53,
  recommendedLevel: 20,
  startResources: { alloy: 600, ether: 280 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 1.2,
  reinforcements: [
    { id: 'odraBrood', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 8 }, spawnPointId: 'deepCamp', targetPointId: 'rim', label: '오드라의 굴의 무리',
      groups: [{ unitId: 'odr_worm', count: 6 }, { unitId: 'odr_spitter', count: 3 }, { unitId: 'odr_digger', count: 2 }],
      who: '오드라', text: '둥지. 전부. 왔다. 끝내자.' },
    { id: 'kshirPack', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 200 }, spawnPointId: 'deepCamp', targetPointId: 'rim', label: '크쉬르의 사냥 무리',
      groups: [{ unitId: 'ksh_jaw', count: 8 }, { unitId: 'ksh_thrower', count: 3 }, { unitId: 'ksh_maw', count: 1 }],
      who: '크쉬르', text: '…배고프다. 그래도. 먹지 않는다. 끊는다.' },
    { id: 'urshaHand', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 400 }, spawnPointId: 'deepCamp', targetPointId: 'rim', label: '우르샤가 보낸 심해 무리',
      groups: [{ unitId: 'urs_tendril', count: 6 }, { unitId: 'urs_inker', count: 3 }, { unitId: 'urs_bog', count: 1 }],
      who: '우르샤', text: '…놓았다. …잠깐. 괜찮다.' },
  ],
  tunnels: [
    { id: 'toRim', a: { x: 640, y: 1350 }, b: { x: 1650, y: 1450 }, radius: 80, travel: 3, label: '오드라의 굴' },
    { id: 'rotW', a: { x: 3050, y: 200 }, b: { x: 950, y: 300 }, radius: 70, travel: 4, side: 'enemy', label: '미친 무리의 굴' },
  ],
  collapses: [
    { id: 'rimFall', pos: 'pit', radius: 130, warn: 3, damage: 180, blockFor: 7, after: 'rim', at: 30, every: 32, spread: 650, spawnWave: 'holePit' },
    { id: 'roof', pos: 'rim', radius: 120, warn: 3, damage: 160, blockFor: 6, after: 'rim', at: 60, every: 34, spread: 380 },
  ],
  map: {
    width: 3200,
    height: 1800,
    terrain: {
      contourSeed: 1643,
      biome: 'volcano',
      blockers: [
        [{ x: 1050, y: 560 }, { x: 1220, y: 540 }, { x: 1240, y: 780 }, { x: 1070, y: 800 }],
        [{ x: 1050, y: 1000 }, { x: 1220, y: 980 }, { x: 1240, y: 1220 }, { x: 1070, y: 1240 }],
        [{ x: 2200, y: 320 }, { x: 2360, y: 300 }, { x: 2380, y: 520 }, { x: 2220, y: 540 }],
        [{ x: 2200, y: 1280 }, { x: 2360, y: 1260 }, { x: 2380, y: 1480 }, { x: 2220, y: 1500 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 280, y: 900 }, radius: 100, label: '방위대 구덩이 진지', hp: 14000, turret: { damage: 76, cooldown: 0.8, range: 300 } },
      { id: 'deepCamp', kind: 'waypoint', pos: { x: 560, y: 1500 }, radius: 60, label: '심층족의 굴' },
      { id: 'rim', kind: 'relay', post: 'outpost', pos: { x: 1550, y: 900 }, radius: 100, label: '구덩이 가장자리', captureTime: 18,
        garrison: [{ unitId: 'cd_rootNode', count: 1 }, { unitId: 'cd_tentacle', count: 1 }, { unitId: 'cd_spitter', count: 3 }, { unitId: 'cd_worm', count: 6 }] },
      { id: 'coreSite', kind: 'waypoint', pos: { x: 2300, y: 900 }, radius: 120, label: '뿌리 군락의 핵' },
      { id: 'deepE', kind: 'waypoint', pos: { x: 2950, y: 1450 }, radius: 100, label: '깊은 굴' },
      { id: 'pit', kind: 'waypoint', pos: { x: 2700, y: 900 }, radius: 160, label: '굶주림의 뿌리 심장' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 620, y: 380 }, radius: 60, label: '진지 뒤 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 900, y: 1500 }, radius: 60, label: '진지 앞 에테르', captureTime: 6, etherPerSecond: 1.6 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1700, y: 300 }, radius: 60, label: '구덩이 위 광맥', captureTime: 9, alloyPerSecond: 3 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1750, y: 1600 }, radius: 60, label: '구덩이 밑 에테르', captureTime: 10, etherPerSecond: 2 },
      { id: 'spE', kind: 'spawn', pos: { x: 3120, y: 900 }, radius: 60, direction: 'east', label: '뿌리 너머' },
      { id: 'spNE', kind: 'spawn', pos: { x: 3050, y: 100 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 3050, y: 1720 }, radius: 50, direction: 'southEast' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'rim', type: 'capture', pointId: 'rim', label: '구덩이 가장자리 쥐기' },
    {
      id: 'heart', type: 'bossRush', label: '뿌리 셋 끊기', targetPointId: 'rim',
      stages: [
        { unitId: 'cd15_core', label: '뿌리 군락의 핵', spawnAt: 'coreSite', intermission: 25, escorts: [{ unitId: 'cd_tentacle', count: 2 }, { unitId: 'cd_spitter', count: 3 }] },
        { unitId: 'cd15_colossus', label: '뿌리에 먹힌 굴의 거수', spawnAt: 'deepE', intermission: 35, escorts: [{ unitId: 'cd_maw', count: 1 }, { unitId: 'cd_jaw', count: 6 }] },
        { unitId: 'cd_rootHeart', label: '굶주림의 뿌리 심장', spawnAt: 'pit', intermission: 35, escorts: [{ unitId: 'cd_tentacle', count: 2 }, { unitId: 'cd_eye', count: 1 }, { unitId: 'cd_worm', count: 8 }] },
      ],
    },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '방위대 구덩이 진지를 지켜라' },
  ],
  supplies: [
    { id: 'sup1', trigger: { type: 'time', at: 110 }, alloy: 320, ether: 160, label: '오드라가 굴로 밀어 올린 에테르' },
    { id: 'sup2', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 4 }, alloy: 440, ether: 180, label: '잠깬터 마지막 보급' },
    { id: 'sup3', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 260 }, alloy: 480, ether: 190, label: '정원에서 보낸 결정 보급' },
    { id: 'sup4', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 500 }, alloy: 520, ether: 200, label: '결전 보급' },
  ],
  waves: [
    { id: 'x01', label: '미친 굴벌레 떼', trigger: { type: 'time', at: 60 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'cd_worm', count: 7, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'x02', label: '굴로 솟은 사냥 무리', trigger: { type: 'time', at: 150 }, spawnPointId: 'spNE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }, { unitId: 'cd_thrower', count: 2, spawnInterval: 0.6 }] },
    { id: 'x03', label: '가장자리를 되찾으려는 무리', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 50 }, spawnPointId: 'spSE', targetPointId: 'rim', warningLead: 16,
      groups: [{ unitId: 'cd_bog', count: 1 }, { unitId: 'cd_inker', count: 2, spawnInterval: 0.8 }, { unitId: 'cd_tendril', count: 6, spawnInterval: 0.3 }] },
    { id: 'x04', label: '진지를 노리는 알집 운반자', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 130 }, spawnPointId: 'spNE', tunnelId: 'rotW', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'cd_eggsac', count: 1 }, { unitId: 'cd_worm', count: 4, spawnInterval: 0.3 }] },
    { id: 'x05', label: '덫거미 무리', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 230 }, spawnPointId: 'spNE', targetPointId: 'rim', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'cd_trapper', count: 1 }, { unitId: 'cd_thrower', count: 2, spawnInterval: 0.6 }, { unitId: 'cd_jaw', count: 4, spawnInterval: 0.3 }] },
    { id: 'x06', label: '굴착 거수', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 330 }, spawnPointId: 'spSE', targetPointId: 'rim', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'cd_digger', count: 1 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }, { unitId: 'cd_worm', count: 4, spawnInterval: 0.3 }] },
    { id: 'x07', label: '심장을 지키는 무리', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 450 }, spawnPointId: 'spE', targetPointId: 'rim', warningLead: 18, tactic: 'muster',
      groups: [{ unitId: 'cd_eye', count: 1 }, { unitId: 'cd_maw', count: 1 }, { unitId: 'cd_bog', count: 1 }, { unitId: 'cd_jaw', count: 6, spawnInterval: 0.3 }] },
    { id: 'x08', label: '마지막 무리', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 560 }, spawnPointId: 'spNE', targetPointId: 'rim', warningLead: 18,
      groups: [{ unitId: 'cd_worm', count: 8, spawnInterval: 0.3 }, { unitId: 'cd_spitter', count: 2, spawnInterval: 0.8 }] },
    { id: 'holePit', label: '구덩이에서 솟은 무리', trigger: { type: 'time', at: 0 }, spawnPointId: 'pit', targetPointId: 'rim', warningLead: 0, fromCollapse: true, quiet: true,
      groups: [{ unitId: 'cd_worm', count: 2 }, { unitId: 'cd_tendril', count: 1 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '관제', text: '구덩이 아래 생체 반응 하나. 크기를 잴 수 없습니다. 모든 뿌리가 그리로 모입니다.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 90 }, who: '셀린', text: '저건 굶주림 자체가 아니에요. 굶주림이 땅에 내린 뿌리예요. 심장만 끊으면 나머지는 시들어요.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 3 }, who: '하나', text: '가장자리 확보! 오드라 무리가 굴에서 올라와요. 크쉬르도, 우르샤도 오고 있대요!', tone: 'good' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 120 }, who: '모르간', text: '버팀대 셋은 그대로 서 있어요. 우르샤가 잠깐 손을 놓아도 봉인은 안 흔들려요. 그러려고 세운 거니까.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 240 }, who: '로건', text: '뿌리 위에 오래 있던 병력은 내가 보는 대로 뒤로 뺀다. 끝까지 같이 가자.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 380 }, who: '룩', text: '땅 밑까지 내려와서 심장이랑 싸우게 될 줄은 몰랐네요. 이력서에 쓸 줄 하나 늘었습니다.' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 520 }, who: '오드라', text: '심장. 뛴다. 우리. 심장도. 뛴다. 더. 세게.' },
    { id: 'r8', trigger: { type: 'afterObjective', objectiveId: 'rim', delay: 620 }, who: '벡스', text: '저 심장 터지면 불꽃놀이 하는 거지? 남은 폭약 다 챙겨 왔어.' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '선주의 방 아래 구덩이입니다. 굶주림의 뿌리가 모두 이곳에서 뻗어 나갑니다.' },
      { who: '오드라', text: '여기서. 먹었다. 우리를. 오래.' },
      { who: '크쉬르', text: '…사냥. 마지막. 기다린다. …지금.' },
      { who: '우르샤', text: '…같이.' },
      { who: '하나', text: '기록 판에 「아래에 남아야 했다」고 적혀 있었어요. 이번엔 아무도 혼자 남지 않아요.' },
      { who: '관제', text: '모든 부대, 출격. 이번에도 아무도 사라지지 않습니다.' },
    ],
    outro: [
      { who: '관제', text: '뿌리 심장 정지. 굴 전체의 뿌리가… 시들고 있습니다.' },
      { who: '셀린', text: '미친 무리 몇이 멈췄어요. 눈빛이 돌아와요. …다는 아니에요. 몇은, 돌아오지 못했어요.' },
      { who: '오드라', text: '굴이. 조용하다. 오랜만에.' },
      { who: '우르샤', text: '…혼자. 아니다. …이제.' },
      { who: '크쉬르', text: '…참았다. 끝까지.' },
      { who: '관제', text: '마을 위에 떠 있던 흰 빛이 하늘로 물러갑니다. 끝까지 지켜보고 간 모양입니다.' },
      { who: '관제', text: '16장 작전 완료. 페이즈 3 「땅 밑」 끝. 모두, 수고하셨습니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bRhFast', type: 'finishWithin', seconds: 960, label: '16분 안에 승리', reward: { commanderExp: 280, frontierData: 48 } },
    { id: 'bRhBase', type: 'baseHpAbove', ratio: 0.5, label: '진지 내구도 50% 이상 지키며 승리', reward: { commanderExp: 240, frontierData: 40 } },
    { id: 'bRhKills', type: 'kills', count: 50, label: '적 50기 처치', reward: { commanderExp: 260, frontierData: 44 } },
  ],
  rewards: {
    commanderExp: 4000,
    frontierData: 620,
    firstClearBonus: { commanderExp: 2200, frontierData: 400 },
  },
};

export default mission;
