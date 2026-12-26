import type { MissionDef } from '../../engine/types';

/** 2장 두 번째 작전: 협곡에 고립된 조사대의 신호기 두 곳을 되찾고, 몰려오는 군체를 전멸시킨다 */
const mission: MissionDef = {
  id: 'shadowCanyon',
  name: '그림자 협곡 구조',
  chapter: 2,
  briefing:
    '먼저 들어간 조사대가 협곡에서 연락이 끊겼다. 남은 구조 신호기 두 곳을 차례로 되찾아 생존자 위치를 확인하라. 신호를 다 잡으면 군체가 협곡 양쪽에서 쏟아져 나온다. 모두 쓸어버려 철수로를 열어라.',
  order: 6,
  recommendedLevel: 8,
  startResources: { alloy: 300, ether: 100 },
  baseAlloyPerSecond: 6.5,
  map: {
    width: 2800,
    height: 1500,
    terrain: {
      contourSeed: 6262,
      biome: 'shadow',
      blockers: [
        [{ x: 600, y: 0 }, { x: 2300, y: 0 }, { x: 2250, y: 420 }, { x: 1500, y: 470 }, { x: 650, y: 420 }],
        [{ x: 600, y: 1500 }, { x: 650, y: 1080 }, { x: 1500, y: 1030 }, { x: 2250, y: 1080 }, { x: 2300, y: 1500 }],
        [{ x: 1380, y: 680 }, { x: 1520, y: 660 }, { x: 1540, y: 820 }, { x: 1400, y: 840 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 230, y: 750 }, radius: 95, label: '협곡 입구 기지', hp: 4400, turret: { damage: 28, cooldown: 0.85, range: 240 } },
      { id: 'sigA', kind: 'relay', post: 'signal', pos: { x: 1000, y: 620 }, radius: 85, label: '구조 신호기 1', captureTime: 14,
        garrison: [{ unitId: 'en_spitter', count: 3 }, { unitId: 'en_mite', count: 8 }] },
      { id: 'sigB', kind: 'relay', post: 'signal', pos: { x: 2000, y: 860 }, radius: 85, label: '구조 신호기 2', captureTime: 16,
        garrison: [{ unitId: 'en_carapace', count: 2 }, { unitId: 'en_spitter', count: 2 }, { unitId: 'en_wraith', count: 3 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 520, y: 520 }, radius: 60, label: '입구 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 1450, y: 950 }, radius: 55, label: '협곡 결정', captureTime: 7, etherPerSecond: 1.5 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 2500, y: 600 }, radius: 60, label: '안쪽 광맥', captureTime: 8, alloyPerSecond: 2.5 },
      { id: 'spE', kind: 'spawn', pos: { x: 2760, y: 750 }, radius: 50, direction: 'east' },
      { id: 'spNE', kind: 'spawn', pos: { x: 2500, y: 60 }, radius: 50, direction: 'northEast' },
      { id: 'spSE', kind: 'spawn', pos: { x: 2500, y: 1440 }, radius: 50, direction: 'southEast' },
      { id: 'spN', kind: 'spawn', pos: { x: 1000, y: 40 }, radius: 50, direction: 'north' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capA', type: 'capture', pointId: 'sigA', label: '구조 신호기 1 되찾기' },
    { id: 'capB', type: 'capture', pointId: 'sigB', label: '구조 신호기 2 되찾기' },
    { id: 'purge', type: 'intercept', waveIds: ['g05', 'g06', 'g07'], maxLeaks: 99, label: '협곡을 메운 군체 전멸' },
  ],
  failConditions: [
    { id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '협곡 입구 기지를 지켜라' },
  ],
  waves: [
    { id: 'g01', label: '협곡 진드기', trigger: { type: 'time', at: 45 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 15,
      groups: [{ unitId: 'en_mite', count: 14, spawnInterval: 0.3 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
    { id: 'g02', label: '절벽 위 비행 떼', trigger: { type: 'time', at: 120 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_wraith', count: 5, spawnInterval: 0.6 }] },
    { id: 'g03', label: '신호기 쟁탈', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 15 }, spawnPointId: 'spE', targetPointId: 'sigA', warningLead: 18,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 2 }, { unitId: 'en_mite', count: 10, spawnInterval: 0.35 }] },
    { id: 'g04', label: '남동 비행 편대', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 50 }, spawnPointId: 'spSE', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_wraith', count: 6, spawnInterval: 0.6 }, { unitId: 'en_spitter', count: 2, spawnInterval: 1 }] },
    { id: 'g05', label: '협곡 범람: 동쪽', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 12 }, spawnPointId: 'spE', targetPointId: 'sigB', warningLead: 20,
      groups: [{ unitId: 'en_carapace', count: 3, spawnInterval: 2 }, { unitId: 'en_spitter', count: 4, spawnInterval: 0.8 }, { unitId: 'en_mite', count: 14, spawnInterval: 0.3 }] },
    { id: 'g06', label: '협곡 범람: 북동 하늘', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 35 }, spawnPointId: 'spNE', targetPointId: 'sigB', warningLead: 20,
      groups: [{ unitId: 'en_wraith', count: 10, spawnInterval: 0.5 }, { unitId: 'en_spitter', count: 3, spawnInterval: 1 }] },
    { id: 'g07', label: '협곡 범람: 남동', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 60 }, spawnPointId: 'spSE', targetPointId: 'sigB', warningLead: 20,
      groups: [{ unitId: 'en_carapace', count: 2, spawnInterval: 2 }, { unitId: 'en_mite', count: 16, spawnInterval: 0.3 }, { unitId: 'en_wraith', count: 3, spawnInterval: 0.7 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 3 }, who: '룩', text: '의무 장교 룩입니다. 조사대 일곱 명, 아직 신호는 살아 있어요. 서둘러 주세요.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capA', delay: 2 }, who: '룩', text: '첫 신호기에서 네 명 확인! 다친 사람은 있지만 다 살아 있습니다.', tone: 'good' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capB', delay: 2 }, who: '하나', text: '나머지 세 명 확인… 그런데 협곡 양쪽 신호가 한꺼번에 깨어났어요! 몰려옵니다!', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '교두보 확보 직후, 먼저 들어갔던 조사대가 협곡 안에서 연락이 끊겼습니다.' },
      { who: '룩', text: '구조 신호기 두 곳에서 약한 신호가 나옵니다. 둘 다 되찾으면 모두 데리고 나올 수 있어요.' },
      { who: '하나', text: '협곡 위 절벽은 비행 군체가 넘나드는 길이에요. 기지 쪽 하늘도 잘 봐 주세요.' },
    ],
    outro: [
      { who: '룩', text: '일곱 명 모두 수송선에 태웠습니다. …조사대장이 이상한 말을 해요. 협곡 끝에 "어미"가 있다고.' },
      { who: '벡스', text: '폭파 전문가 벡스. 그 어미라는 거, 둥지째 날려 버리면 되는 거죠? 장약은 넉넉합니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bCanyon2Nodes', type: 'holdPoints', pointIds: ['alloyW', 'etherC', 'alloyE'], label: '광맥·결정 3곳 동시 확보', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bCanyon2Fast', type: 'finishWithin', seconds: 720, label: '12분 안에 승리', reward: { commanderExp: 130, frontierData: 20 } },
    { id: 'bCanyon2Kills', type: 'kills', count: 65, label: '적 65기 처치', reward: { commanderExp: 120, frontierData: 19 } },
  ],
  rewards: {
    commanderExp: 730,
    frontierData: 100,
    firstClearBonus: { commanderExp: 390, frontierData: 70 },
  },
};

export default mission;
