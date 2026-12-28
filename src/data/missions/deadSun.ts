import type { MissionDef } from '../../engine/types';

/**
 * 18장 마지막 작전 (5.46): 꺼진 해. 해의 제단을 홀로 지켜 온 마지막 기사 「카르 오르덴」과 맞선다(보스).
 * 제단 둘레 거울탑 셋을 켤수록 오르덴이 받는 피해가 는다. 둘만 켜면 오르덴이 나오니, 셋째 탑을 켜고 맞을지 바로 맞을지 고른다.
 * 이야기 기준: docs/story/phase4-ch17-20.md (해의 빛을 누가 가져갔는지 말하지 않는다)
 */
const mission: MissionDef = {
  id: 'deadSun',
  name: '꺼진 해',
  chapter: 18,
  order: 59,
  recommendedLevel: 20,
  enemyBoost: { hp: 0.5, damage: 0.35 },
  daylight: 0.09,
  briefing:
    '제단 위에 식은 해가 떠 있고, 그 앞을 기사 한 사람이 지킨다. 「카르 오르덴」. 모두를 문으로 보내고 홀로 남은 태양족의 마지막 기사다. 너무 오래 혼자 버틴 탓에 다가오는 이를 모두 도둑으로 안다. 쓰러뜨리려는 것이 아니라 말을 들려주려는 싸움이다.',
  notes: [
    '북쪽과 남쪽 거울탑을 켜면 오르덴이 움직인다.',
    '제단 뒤 셋째 탑까지 켜 두면 싸움이 한결 쉬워진다.',
  ],
  startResources: { alloy: 660, ether: 300 },
  baseAlloyPerSecond: 10,
  baseEtherPerSecond: 2.8,
  map: {
    width: 3000,
    height: 1700,
    terrain: {
      contourSeed: 1859,
      biome: 'suncity',
      blockers: [
        [{ x: 660, y: 480 }, { x: 860, y: 480 }, { x: 860, y: 670 }, { x: 660, y: 670 }],
        [{ x: 660, y: 1030 }, { x: 860, y: 1030 }, { x: 860, y: 1220 }, { x: 660, y: 1220 }],
        [{ x: 1500, y: 580 }, { x: 1670, y: 580 }, { x: 1670, y: 740 }, { x: 1500, y: 740 }],
        [{ x: 1500, y: 960 }, { x: 1670, y: 960 }, { x: 1670, y: 1120 }, { x: 1500, y: 1120 }],
        [{ x: 2060, y: 300 }, { x: 2260, y: 300 }, { x: 2260, y: 480 }, { x: 2060, y: 480 }],
        [{ x: 2060, y: 1220 }, { x: 2260, y: 1220 }, { x: 2260, y: 1400 }, { x: 2060, y: 1400 }],
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 270, y: 850 }, radius: 100, label: '제단 앞 진지', hp: 14000, turret: { damage: 78, cooldown: 0.8, range: 300 } },
      { id: 'mirrorN', kind: 'relic', relic: 'mirror', links: ['mirrorS', 'mirrorE'], pos: { x: 1250, y: 400 }, radius: 75, label: '북쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_hollowGuard', count: 4 }, { unitId: 'en_hollowArcher', count: 4 }] },
      { id: 'mirrorS', kind: 'relic', relic: 'mirror', links: ['mirrorE'], pos: { x: 1250, y: 1300 }, radius: 75, label: '남쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_hollowGuard', count: 3 }, { unitId: 'en_hollowRider', count: 2 }, { unitId: 'en_hollowArcher', count: 2 }] },
      { id: 'mirrorE', kind: 'relic', relic: 'mirror', pos: { x: 1900, y: 850 }, radius: 75, label: '제단 앞 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_hollowGuard', count: 4 }, { unitId: 'en_hollowArcher', count: 3 }] },
      { id: 'altar', kind: 'waypoint', prop: 'deadSun', pos: { x: 2600, y: 850 }, radius: 150, label: '꺼진 해' },
      { id: 'seat', kind: 'waypoint', pos: { x: 2400, y: 850 }, radius: 60 },
      { id: 'front', kind: 'waypoint', pos: { x: 1250, y: 850 }, radius: 90, label: '빛길 한가운데' },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 560, y: 340 }, radius: 60, label: '봉헌 창고', captureTime: 6, alloyPerSecond: 2.8 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 560, y: 1370 }, radius: 60, label: '꺼진 등불터', captureTime: 6, etherPerSecond: 2 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1780, y: 1380 }, radius: 60, label: '무너진 회당', captureTime: 9, alloyPerSecond: 3.2 },
      { id: 'etherE', kind: 'etherNode', pos: { x: 1780, y: 300 }, radius: 60, label: '노래비', captureTime: 10, etherPerSecond: 2.4 },
      { id: 'spE', kind: 'spawn', pos: { x: 2900, y: 420 }, radius: 55, direction: 'east' },
      { id: 'spN', kind: 'spawn', pos: { x: 1500, y: 70 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1500, y: 1630 }, radius: 50, direction: 'south' },
    ],
    paths: [],
  },
  objectives: [
    { id: 'capN', type: 'capture', pointId: 'mirrorN', label: '북쪽 거울탑 켜기' },
    { id: 'capS', type: 'capture', pointId: 'mirrorS', label: '남쪽 거울탑 켜기' },
    { id: 'knight', type: 'bossRush', label: '마지막 기사 「카르 오르덴」 멈추기', targetPointId: 'front',
      stages: [{ unitId: 'en_lastKnight', label: '마지막 기사 「카르 오르덴」', spawnAt: 'seat', intermission: 45, escorts: [{ unitId: 'en_hollowGuard', count: 4 }, { unitId: 'en_hollowArcher', count: 3 }] }] },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '제단 앞 진지를 지켜라' }],
  supplies: [
    { id: 's1', trigger: { type: 'time', at: 120 }, alloy: 360, ether: 170, label: '도시 보급' },
    { id: 's2', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 5 }, alloy: 540, ether: 230, label: '제단 앞 보급' },
    { id: 's3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 150 }, alloy: 500, ether: 210, label: '뒤따라온 보급' },
  ],
  waves: [
    { id: 'k1', label: '제단을 지키는 순찰대', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_hollowGuard', count: 4, spawnInterval: 0.7 }, { unitId: 'en_hollowArcher', count: 3, spawnInterval: 0.6 }] },
    { id: 'k2', label: '온기에 끌린 허기', trigger: { type: 'time', at: 135 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_grasp', count: 1 }, { unitId: 'en_leech', count: 12, spawnInterval: 0.3 }] },
    { id: 'k3', label: '북쪽 탑을 끄러 온 기병', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 30 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 14,
      groups: [{ unitId: 'en_hollowRider', count: 3, spawnInterval: 1 }, { unitId: 'en_hollowGuard', count: 3, spawnInterval: 0.7 }] },
    { id: 'k4', label: '남쪽 탑을 끄러 온 대열', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 20 }, spawnPointId: 'spS', targetPointId: 'mirrorS', warningLead: 14,
      groups: [{ unitId: 'en_hollowGuard', count: 4, spawnInterval: 0.7 }, { unitId: 'en_hollowArcher', count: 4, spawnInterval: 0.6 }] },
    { id: 'k5', label: '기사를 따르는 기병', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 115 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_hollowRider', count: 4, spawnInterval: 1 }] },
    { id: 'k6', label: '해가 있던 자리의 손', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 195 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 18,
      groups: [{ unitId: 'en_grasp', count: 3, spawnInterval: 1.5 }, { unitId: 'en_voice', count: 3, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '카르 오르덴', text: '…누구냐. …또, 가지러 왔느냐.', tone: 'warn' },
    { id: 'r2', trigger: { type: 'time', at: 12 }, who: '하나', text: '우리를 도둑으로 알아요. 「또」라고 했어요. 전에도 누가 가져갔다는 거죠?' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 4 }, who: '관제', text: '기사가 움직입니다. 45초 뒤 도착. 제단 앞 거울탑까지 켜면 더 유리합니다.', tone: 'warn' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 62 }, who: '카르 오르덴', text: '남은 것은 이 불씨뿐이다. 이것만은, 못 준다.', tone: 'warn' },
    { id: 'r5', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 72 }, who: '벨로', text: '……들으라. 우리가. 왔노라.' },
    { id: 'r6', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 205 }, who: '아귀', text: '…추워. …여기, 추워.', tone: 'warn' },
  ],
  dialogue: {
    intro: [
      { who: '헬리아', text: '노래의 끝 절에 한 사람이 나온다오. 문이 닫힐 때 안으로 들지 않고 돌아선 기사. 이름은 잊혔소.' },
      { who: '벨로', text: '……카르 오르덴. 칼자루. 새겨져 있다.' },
      { who: '녹스', text: '해의 마지막 불씨를 품고 남았도다. 그 온기로 이제껏 버틴 것이니라. 홀로.' },
      { who: '이레', text: '이백 년도 사람을 그렇게 만드오. 저이는 더 오래요. 말이 닿을 때까지 버텨 주시오.' },
    ],
    outro: [
      { who: '벨로', text: '……카르 벨로. 고하노라. 떠난 이들이 살았노라. 아이가 나고, 노래가 남았노라.' },
      { who: '카르 오르덴', text: '……그 칼. ……그 무늬. ……살았구나. 살았어.' },
      { who: '헬리아', text: '이제 혼자 지키지 않아도 되오. 우리가 있소.' },
      { who: '카르 오르덴', text: '……받아라. 해의 불씨다. ……무겁다. 여럿이 들어라.' },
      { who: '하나', text: '불씨가 켜졌어요. …어? 들리세요? 두드리는 소리가 빨라졌어요. 대답하는 것처럼요!' },
      { who: '관제', text: '소리의 위치가 잡혔습니다. 도시가 아닙니다. 우리가 지나온 회랑의 가장 깊은 곳, 하늘문 자체입니다.' },
      { who: '룩', text: '홈은 도시에서 문으로 흐르고, 소리는 문에서 나고, 저 기사는 「또 가지러 왔느냐」고 물었지요. …물어볼 상대가 정해졌군요.' },
      { who: '관제', text: '18장 작전 완료. 해의 불씨 확보. 회랑 깊은 곳으로 돌아갑니다.' },
    ],
  },
  bonusObjectives: [
    { id: 'bDsFast', type: 'finishWithin', seconds: 780, label: '13분 안에 승리', reward: { commanderExp: 320, frontierData: 56 } },
    { id: 'bDsBase', type: 'baseHpAbove', ratio: 0.55, label: '진지 내구도 55% 이상 지키며 승리', reward: { commanderExp: 290, frontierData: 50 } },
    { id: 'bDsKills', type: 'kills', count: 42, label: '적 42기 처치', reward: { commanderExp: 300, frontierData: 52 } },
  ],
  rewards: { commanderExp: 4900, frontierData: 770, firstClearBonus: { commanderExp: 2750, frontierData: 480 } },
};

export default mission;
