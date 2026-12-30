import type { MissionDef } from '../../engine/types';

/**
 * 19장 첫 작전 (5.47): 돌에 남은 목소리. 회랑 깊은 곳, 선주의 기록 회당. 기록석 셋을 차례로 깨워 끊긴 기록을 잇는다.
 * 돌 하나가 깨어날 때마다 이야기 한 토막과 선주의 메아리(우리 편)가 나온다. 이야기 기준: docs/story/phase4-ch17-20.md
 */
const mission: MissionDef = {
  id: 'stoneVoices',
  name: '돌에 남은 목소리',
  chapter: 19,
  order: 60,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  briefing:
    '회랑의 가장 깊은 곳에 선주가 남긴 기록 회당이 있다. 기록석 셋을 차례로 깨워라. 파수대는 이 기록을 숨기라는 명령을 받았고, 문틈으로는 식은 불똥이 새어 든다.',
  notes: [
    '돌이 깨어나면 옛 기록이 들리고, 돌 속에 머물던 선주의 메아리가 우리 편으로 걸어 나온다.',
    '가운데 무너진 벽을 부수면 지름길이 열린다.',
  ],
  startResources: { alloy: 620, ether: 270 },
  baseAlloyPerSecond: 10.5,
  baseEtherPerSecond: 1.3,
  map: {
    width: 3100,
    height: 1500,
    terrain: {
      contourSeed: 1907,
      biome: 'deepgate',
      blockers: [
        [{ x: 640, y: 430 }, { x: 860, y: 430 }, { x: 860, y: 590 }, { x: 640, y: 590 }],
        [{ x: 640, y: 910 }, { x: 860, y: 910 }, { x: 860, y: 1070 }, { x: 640, y: 1070 }],
        [{ x: 1290, y: 200 }, { x: 1390, y: 200 }, { x: 1390, y: 620 }, { x: 1290, y: 620 }],
        [{ x: 1290, y: 840 }, { x: 1390, y: 840 }, { x: 1390, y: 1250 }, { x: 1290, y: 1250 }],
        [{ x: 1720, y: 560 }, { x: 1960, y: 560 }, { x: 1960, y: 720 }, { x: 1720, y: 720 }],
        [{ x: 2180, y: 900 }, { x: 2400, y: 900 }, { x: 2400, y: 1060 }, { x: 2180, y: 1060 }],
        [{ x: 2180, y: 340 }, { x: 2400, y: 340 }, { x: 2400, y: 500 }, { x: 2180, y: 500 }],
      ],
      gates: [
        { id: 'shelfWall', kind: 'wall', pointId: 'shelfPt', poly: [{ x: 1290, y: 625 }, { x: 1390, y: 625 }, { x: 1390, y: 835 }, { x: 1290, y: 835 }] },
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 260, y: 750 }, radius: 95, label: '회당 앞 진지', hp: 12500, turret: { damage: 94, cooldown: 0.8, range: 300 } },
      { id: 'rec1', kind: 'relic', relic: 'record', pos: { x: 1080, y: 380 }, radius: 70, label: '첫째 기록석', captureTime: 12,
        garrison: [{ unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 6 }] },
      { id: 'rec2', kind: 'relic', relic: 'record', pos: { x: 1640, y: 1130 }, radius: 70, label: '둘째 기록석', captureTime: 14,
        garrison: [{ unitId: 'en_colossus', count: 2 }, { unitId: 'en_spear', count: 3 }, { unitId: 'en_shard', count: 4 }] },
      { id: 'rec3', kind: 'relic', relic: 'record', pos: { x: 2700, y: 750 }, radius: 75, label: '셋째 기록석', captureTime: 16,
        garrison: [{ unitId: 'en_colossus', count: 3 }, { unitId: 'en_obelisk', count: 2 }, { unitId: 'en_spear', count: 3 }] },
      { id: 'shelfPt', kind: 'waypoint', pos: { x: 1340, y: 730 }, radius: 80, label: '무너진 기록 벽', hp: 9000 },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 470, y: 330 }, radius: 60, label: '회당 앞 광맥', captureTime: 6, alloyPerSecond: 2.6 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 470, y: 1190 }, radius: 60, label: '홈에 고인 빛', captureTime: 6, etherPerSecond: 1.8 },
      { id: 'alloyC', kind: 'alloyNode', pos: { x: 1640, y: 330 }, radius: 60, label: '기둥 뒤 광맥', captureTime: 9, alloyPerSecond: 3.1 },
      { id: 'etherC', kind: 'etherNode', pos: { x: 2050, y: 1240 }, radius: 60, label: '깊은 홈의 빛', captureTime: 10, etherPerSecond: 2.1 },
      { id: 'spE', kind: 'spawn', pos: { x: 3030, y: 750 }, radius: 55, direction: 'east', label: '문 쪽' },
      { id: 'spN', kind: 'spawn', pos: { x: 2020, y: 90 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 2560, y: 1410 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'wake1', type: 'capture', pointId: 'rec1', label: '첫째 기록석 깨우기' },
    { id: 'wake2', type: 'capture', pointId: 'rec2', label: '둘째 기록석 깨우기' },
    { id: 'wake3', type: 'capture', pointId: 'rec3', label: '셋째 기록석 깨우기' },
    { id: 'read', type: 'holdOut', duration: 140, pointId: 'rec3', label: '하나가 끊긴 줄을 읽는 동안 기록석 지키기' },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '회당 앞 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 360, ether: 170, label: '회랑 보급' },
    { id: 's2', trigger: { type: 'afterObjective', objectiveId: 'wake2', delay: 5 }, alloy: 480, ether: 200, label: '회당 보급' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'wake3', delay: 5 }, alloy: 500, ether: 210, label: '깊은 곳 보급' },
  ],
  reinforcements: [
    { id: 'e1', trigger: { type: 'afterObjective', objectiveId: 'wake1', delay: 3 }, spawnPointId: 'rec1', targetPointId: 'rec1', label: '선주의 메아리', groups: [{ unitId: 'fp_echo', count: 3 }],
      who: '선주의 기록', text: '「우리는 별과 별 사이에 길을 놓았다. 길에는 빛이 들었다. 빛은 가까운 별에서 끌어 썼다. 첫 별은 태양족의 해였다.」' },
    { id: 'e2', trigger: { type: 'afterObjective', objectiveId: 'wake2', delay: 3 }, spawnPointId: 'rec2', targetPointId: 'rec2', label: '선주의 메아리', groups: [{ unitId: 'fp_echo', count: 4 }],
      who: '선주의 기록', text: '「해가 야위는 것을 보았다. 우리는 길을 끄지 않았다. 다음 해에도, 그다음 해에도. 해가 꺼지고 스무 해 뒤, 빈 해가 눈을 떴다.」' },
    { id: 'e3', trigger: { type: 'afterObjective', objectiveId: 'wake3', delay: 3 }, spawnPointId: 'rec3', targetPointId: 'rec3', label: '선주의 메아리', groups: [{ unitId: 'fp_echo', count: 5 }],
      who: '선주의 기록', text: '「그것은 춥다고 했다. 돌려 달라고 했다. 우리는 그것을 아귀라고 적었다. 문 너머의 것이 부르면, 대답하지 마라. ……」' },
  ],
  waves: [
    { id: 'v1', label: '기록을 지키는 파수대', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_shard', count: 10, spawnInterval: 0.35 }, { unitId: 'en_spear', count: 2, spawnInterval: 1 }] },
    { id: 'v2', label: '문틈으로 새어 든 불똥', trigger: { type: 'time', at: 135 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_coldMote', count: 12, spawnInterval: 0.3 }, { unitId: 'en_coldHusk', count: 1 }] },
    { id: 'v3', label: '첫째 돌을 끄러 온 파수대', trigger: { type: 'afterObjective', objectiveId: 'wake1', delay: 30 }, spawnPointId: 'spN', targetPointId: 'rec1', warningLead: 16,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 2 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.8 }] },
    { id: 'v4', label: '온기를 쫓는 껍데기', trigger: { type: 'afterObjective', objectiveId: 'wake2', delay: 25 }, spawnPointId: 'spS', targetPointId: 'rec2', warningLead: 16,
      groups: [{ unitId: 'en_coldHusk', count: 2, spawnInterval: 1.5 }, { unitId: 'en_coldMote', count: 10, spawnInterval: 0.3 }] },
    { id: 'v5', label: '회당을 막아서는 파수대', trigger: { type: 'afterObjective', objectiveId: 'wake2', delay: 85 }, spawnPointId: 'spN', targetPointId: 'rec1', warningLead: 18, tactic: 'flank',
      groups: [{ unitId: 'en_spear', count: 4, spawnInterval: 0.8 }, { unitId: 'en_shard', count: 8, spawnInterval: 0.3 }] },
    { id: 'v6', label: '마지막 줄을 막으려는 파수대', trigger: { type: 'afterObjective', objectiveId: 'wake3', delay: 18 }, spawnPointId: 'spN', targetPointId: 'rec3', warningLead: 14,
      groups: [{ unitId: 'en_colossus', count: 2, spawnInterval: 1.6 }, { unitId: 'en_obelisk', count: 1 }, { unitId: 'en_spear', count: 3, spawnInterval: 0.7 }] },
    { id: 'v7', label: '문에서 쏟아진 식은 해', trigger: { type: 'afterObjective', objectiveId: 'wake3', delay: 68 }, spawnPointId: 'spE', targetPointId: 'rec3', warningLead: 16,
      groups: [{ unitId: 'en_coldHusk', count: 3, spawnInterval: 1.4 }, { unitId: 'en_coldMote', count: 14, spawnInterval: 0.25 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '룩', text: '책장이 아니라 비석입니다. 한 줄 새기는 데 며칠은 걸렸을 겁니다. 그런데 이만큼입니다.' },
    { id: 'r2', trigger: { type: 'time', at: 62 }, who: '파수대', text: '「명령. 기록을. 덮어 두라. 그들이. 부끄러워했다.」', tone: 'warn' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'wake1', delay: 14 }, who: '헬리아', text: '……첫 별이, 우리 해였다고 했소? 다시 읽어 주시오. 한 번만 더.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'wake2', delay: 14 }, who: '하나', text: '아귀가 해를 먹은 게 아니에요. 순서가 거꾸로예요. 빛을 다 빼앗긴 해가… 아귀가 된 거예요.' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'wake2', delay: 40 }, who: '녹스', text: '해가 먼저 야위었도다. 노래가 옳았느니라. 이제야 뜻을 알겠노라.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'wake3', delay: 40 }, who: '아귀', text: '…내 빛. …어디 있어. …추워.', tone: 'warn' },
    { id: 'r7', trigger: { type: 'afterObjective', objectiveId: 'wake3', delay: 110 }, who: '하나', text: '뒷줄이 돌가루에 덮여 있었어요. 거의 다 읽었어요. 조금만 더요!' },
  ],
  dialogue: {
    intro: [
      { who: '관제', text: '회랑 최심부 진입. 두드리는 소리의 간격이 짧아졌습니다. 그리고 약해졌습니다.' },
      { who: '하나', text: '벽이 전부 글자예요. 선주의 방에서 끊긴 기록이 여기로 이어져요. 빛이 도는 돌이 셋 있어요.' },
      { who: '모르간', text: '바닥 홈도 여기서 다 모이네요. 열두 줄기가 아니에요. 수백 줄기예요.' },
      { who: '이레', text: '나도 기록을 숨긴 적이 있소. 숨기는 데는 이유가 있지. 그래도 읽어야 하오.' },
    ],
    outro: [
      { who: '하나', text: '읽을게요. 「문 너머의 것이 부르면, 대답하지 마라. ……우리가 먼저 굶겼다.」' },
      { who: '룩', text: '경고가 아니었군요. 자백이었습니다.' },
      { who: '헬리아', text: '…할머니는 해가 먹혔다고 하셨소. 다들 그리 믿었소. 해가 아직 저기서 떨고 있는 줄도 모르고.' },
      { who: '벨로', text: '……선주는. 어디 있나.' },
      { who: '하나', text: '한 줄이 더 있어요. 선주의 방에서 끊겼던 그 줄이에요. 「우리는 떠나지 않았다. 우리는 ―」 …그다음은 글자가 아니에요. 화살표예요. 문을 가리켜요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bSvFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 330, frontierData: 58 } },
    { id: 'bSvBase', type: 'baseHpAbove', ratio: 0.6, label: '진지 내구도 60% 이상 지키며 승리', reward: { commanderExp: 300, frontierData: 52 } },
    { id: 'bSvKills', type: 'kills', count: 64, label: '적 64기 처치', reward: { commanderExp: 310, frontierData: 54 } },
  ],
  rewards: { commanderExp: 5100, frontierData: 800, firstClearBonus: { commanderExp: 2900, frontierData: 500 } },
};

export default mission;
