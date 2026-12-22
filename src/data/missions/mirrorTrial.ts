import type { MissionDef } from '../../engine/types';
import { SIDE_CHAPTER } from '../chapters';

/**
 * 5.44 외전 「거울 협곡」: 움직이는 전장 네 가지를 한자리에서 익히는 작전.
 * 다리 장치(건너편에 있어 처음엔 둘러 간다) → 거울탑 셋을 잇기 → 빛길 곁에서 버티기 → 핵심 파괴.
 * 핵심은 바위 벽 뒤에 있다: 벽을 부수면 가깝지만 적도 그 길로 온다. 부수지 않으면 남북으로 돌아간다.
 */
const mission: MissionDef = {
  id: 'mirrorTrial',
  name: '외전: 거울 협곡',
  chapter: SIDE_CHAPTER,
  order: 30,
  recommendedLevel: 8,
  enemyBoost: { hp: 0.35, damage: 0.2 },
  briefing:
    '골짜기 건너에 누가 세웠는지 모를 거울탑 셋이 서 있다. 잔해 군단이 먼저 자리를 잡았고, 핵심은 바위 벽 뒤에 숨겨 두었다. 탑이 부서지기 전에 이어 놓고, 군단을 몰아내라.',
  startResources: { alloy: 300, ether: 90 },
  baseAlloyPerSecond: 6,
  map: {
    width: 2700,
    height: 1500,
    terrain: {
      contourSeed: 5440,
      biome: 'canyon',
      blockers: [
        // 바람을 피할 바위
        [{ x: 520, y: 330 }, { x: 660, y: 310 }, { x: 690, y: 430 }, { x: 540, y: 450 }],
        [{ x: 520, y: 1050 }, { x: 680, y: 1040 }, { x: 670, y: 1170 }, { x: 530, y: 1180 }],
        [{ x: 1480, y: 640 }, { x: 1640, y: 620 }, { x: 1660, y: 800 }, { x: 1500, y: 820 }],
        // 핵심을 감싼 바위 줄기 (가운데 벽 자리를 비운다)
        [{ x: 2130, y: 250 }, { x: 2270, y: 230 }, { x: 2280, y: 670 }, { x: 2140, y: 670 }],
        [{ x: 2140, y: 830 }, { x: 2280, y: 830 }, { x: 2270, y: 1270 }, { x: 2130, y: 1250 }],
      ],
      chasms: [
        [{ x: 955, y: 235 }, { x: 1040, y: 290 }, { x: 1020, y: 400 }, { x: 1085, y: 520 }, { x: 1060, y: 670 }, { x: 890, y: 670 }, { x: 905, y: 560 }, { x: 850, y: 440 }, { x: 890, y: 320 }],
        [{ x: 890, y: 830 }, { x: 1060, y: 830 }, { x: 1050, y: 950 }, { x: 1100, y: 1070 }, { x: 1040, y: 1190 }, { x: 980, y: 1280 }, { x: 900, y: 1210 }, { x: 925, y: 1080 }, { x: 865, y: 960 }],
      ],
      gates: [
        { id: 'bridge', kind: 'bridge', pointId: 'bridgeCtl', a: { x: 880, y: 750 }, b: { x: 1070, y: 750 }, width: 170 },
        { id: 'wall', kind: 'wall', pointId: 'wallPt', poly: [{ x: 2160, y: 660 }, { x: 2260, y: 660 }, { x: 2260, y: 840 }, { x: 2160, y: 840 }] },
      ],
    },
    points: [
      { id: 'playerBase', kind: 'playerBase', pos: { x: 250, y: 750 }, radius: 95, label: '아군 기지', hp: 4600, turret: { damage: 28, cooldown: 0.85, range: 250 } },
      { id: 'bridgeCtl', kind: 'relic', relic: 'bridgeControl', pos: { x: 1230, y: 750 }, radius: 65, label: '다리 장치', captureTime: 9,
        garrison: [{ unitId: 'en_infantry', count: 6 }, { unitId: 'en_raider', count: 1 }] },
      { id: 'mirrorN', kind: 'relic', relic: 'mirror', links: ['mirrorS', 'mirrorE'], pos: { x: 1380, y: 340 }, radius: 70, label: '북쪽 거울탑', captureTime: 12,
        garrison: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_infantry', count: 6 }] },
      { id: 'mirrorS', kind: 'relic', relic: 'mirror', links: ['mirrorE'], pos: { x: 1380, y: 1160 }, radius: 70, label: '남쪽 거울탑', captureTime: 12,
        garrison: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_infantry', count: 6 }] },
      { id: 'mirrorE', kind: 'relic', relic: 'mirror', pos: { x: 1930, y: 750 }, radius: 70, label: '동쪽 거울탑', captureTime: 14,
        garrison: [{ unitId: 'en_crusher', count: 2 }, { unitId: 'en_artillery', count: 1 }, { unitId: 'en_infantry', count: 6 }] },
      { id: 'wallPt', kind: 'waypoint', pos: { x: 2210, y: 750 }, radius: 80, label: '바위 벽', hp: 4000 },
      { id: 'core', kind: 'core', pos: { x: 2480, y: 750 }, radius: 80, label: '잔해 군단 핵심', hp: 9000,
        garrison: [{ unitId: 'en_crusher', count: 3 }, { unitId: 'en_artillery', count: 2 }, { unitId: 'en_infantry', count: 8 }] },
      { id: 'alloyW', kind: 'alloyNode', pos: { x: 480, y: 580 }, radius: 60, label: '자재 광맥', captureTime: 6, alloyPerSecond: 2 },
      { id: 'etherW', kind: 'etherNode', pos: { x: 480, y: 920 }, radius: 60, label: '에테르 샘', captureTime: 6, etherPerSecond: 1.3 },
      { id: 'alloyE', kind: 'alloyNode', pos: { x: 1750, y: 1200 }, radius: 60, label: '협곡 광맥', captureTime: 8, alloyPerSecond: 2.5 },
      { id: 'spN', kind: 'spawn', pos: { x: 1800, y: 60 }, radius: 50, direction: 'north' },
      { id: 'spS', kind: 'spawn', pos: { x: 1900, y: 1440 }, radius: 50, direction: 'south' },
      { id: 'spE', kind: 'spawn', pos: { x: 2640, y: 1050 }, radius: 50, direction: 'east' },
    ],
    paths: [],
  },
  winds: [
    { from: 'north', at: 75, every: 150, warn: 10 },
    { from: 'east', at: 150, every: 150, warn: 10 },
  ],
  objectives: [
    { id: 'capBridge', type: 'capture', pointId: 'bridgeCtl', label: '다리 장치 차지하기' },
    { id: 'capN', type: 'capture', pointId: 'mirrorN', label: '북쪽 거울탑 차지하기' },
    { id: 'capS', type: 'capture', pointId: 'mirrorS', label: '남쪽 거울탑 차지하기' },
    { id: 'capE', type: 'capture', pointId: 'mirrorE', label: '동쪽 거울탑 차지하기' },
    { id: 'hold', type: 'holdOut', duration: 170, pointId: 'mirrorE', label: '빛길이 자리 잡는 동안 거울탑 곁에서 버티기' },
    { id: 'breakCore', type: 'destroy', pointId: 'core', label: '잔해 군단 핵심 부수기' },
  ],
  failConditions: [{ id: 'protectBase', type: 'protect', pointId: 'playerBase', label: '아군 기지를 지켜라' }],
  waves: [
    { id: 'm1', label: '골짜기 정찰대', trigger: { type: 'time', at: 55 }, spawnPointId: 'spN', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'en_infantry', count: 5, spawnInterval: 0.8 }] },
    { id: 'm2', label: '장치를 되찾는 부대', trigger: { type: 'afterObjective', objectiveId: 'capBridge', delay: 25 }, spawnPointId: 'spS', targetPointId: 'bridgeCtl', warningLead: 14,
      groups: [{ unitId: 'en_infantry', count: 6, spawnInterval: 0.7 }, { unitId: 'en_raider', count: 2, spawnInterval: 1 }] },
    { id: 'm3', label: '비행 드론', trigger: { type: 'afterObjective', objectiveId: 'capN', delay: 20 }, spawnPointId: 'spE', targetPointId: 'playerBase', warningLead: 14,
      groups: [{ unitId: 'en_swarmDrone', count: 8, spawnInterval: 0.5 }] },
    { id: 'm4', label: '거울탑을 노리는 부대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 20 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 16,
      groups: [{ unitId: 'en_crusher', count: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.7 }] },
    { id: 'm5', label: '다리로 오는 본대', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 85 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16, tactic: 'muster',
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_artillery', count: 1 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.7 }] },
    { id: 'm6', label: '동쪽 탑을 노리는 부대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 15 }, spawnPointId: 'spE', targetPointId: 'mirrorE', warningLead: 14,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_raider', count: 4, spawnInterval: 0.8 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.7 }] },
    { id: 'm7', label: '다리를 끊으려는 부대', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 55 }, spawnPointId: 'spN', targetPointId: 'bridgeCtl', warningLead: 16, tactic: 'flank',
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_raider', count: 5, spawnInterval: 0.8 }] },
    { id: 'm8', label: '양쪽 탑 공격대 · 남쪽', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 95 }, spawnPointId: 'spS', targetPointId: 'mirrorS', warningLead: 16,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.2 }, { unitId: 'en_infantry', count: 8, spawnInterval: 0.6 }] },
    { id: 'm9', label: '양쪽 탑 공격대 · 북쪽', trigger: { type: 'afterObjective', objectiveId: 'capE', delay: 100 }, spawnPointId: 'spN', targetPointId: 'mirrorN', warningLead: 16,
      groups: [{ unitId: 'en_crusher', count: 2, spawnInterval: 1.5 }, { unitId: 'en_swarmDrone', count: 10, spawnInterval: 0.4 }, { unitId: 'en_infantry', count: 6, spawnInterval: 0.6 }] },
    { id: 'm10', label: '마지막 반격', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 40 }, spawnPointId: 'spS', targetPointId: 'playerBase', warningLead: 16,
      groups: [{ unitId: 'en_crusher', count: 3, spawnInterval: 1.5 }, { unitId: 'en_artillery', count: 2, spawnInterval: 1.2 }, { unitId: 'en_raider', count: 6, spawnInterval: 0.8 }] },
  ],
  radioScript: [
    { id: 'r1', trigger: { type: 'time', at: 4 }, who: '하나', text: '다리가 끊겨 있어요. 장치는 건너편에 있네요. 처음 한 번은 골짜기 위나 아래로 돌아가야 해요.' },
    { id: 'r2', trigger: { type: 'afterObjective', objectiveId: 'capBridge', delay: 6 }, who: '룩', text: '이제 다리가 우리 목숨줄입니다. 장치에 몇 명은 남겨 두시죠.' },
    { id: 'r3', trigger: { type: 'afterObjective', objectiveId: 'capS', delay: 4 }, who: '하나', text: '탑 사이에 빛이 이어졌어요! 저 위에서 싸우면 상처가 아물어요.' },
    { id: 'r4', trigger: { type: 'afterObjective', objectiveId: 'hold', delay: 3 }, who: '벡스', text: '핵심은 바위 벽 뒤입니다. 병력을 고르고 벽을 누르면 부술 수 있어요. 돌아가도 되고요. 벽이 없으면 적도 곧장 나옵니다.' },
  ],
  dialogue: {
    intro: [
      { who: '하나', text: '이 탑들, 지도에 없어요. 봉화도 신호탑도 아니에요. 그냥… 빛을 받아서 옆으로 넘겨줘요.' },
      { who: '룩', text: '거울을 탑으로 세운다라. 해가 어지간히 귀한 동네였나 봅니다.' },
      { who: '관제', text: '쉬는 날이지만, 잔해 군단이 먼저 자리를 잡았습니다. 탑이 부서지기 전에 정리합시다.' },
    ],
    outro: [
      { who: '하나', text: '탑 밑에 글자가 있어요. 「받은 만큼 넘겨줄 것.」' },
      { who: '룩', text: '좋은 말이군요. 보급 담당에게도 보여 주고 싶습니다.' },
      { who: '하나', text: '그런데 이 탑들, 전부 북쪽을 보고 서 있어요. 여기서 끝이 아닌가 봐요.' },
    ],
  },
  bonusObjectives: [
    { id: 'bTrialFast', type: 'finishWithin', seconds: 600, label: '10분 안에 승리', reward: { commanderExp: 140, frontierData: 24 } },
    { id: 'bTrialBase', type: 'baseHpAbove', ratio: 0.7, label: '기지 내구도 70% 이상 지키며 승리', reward: { commanderExp: 110, frontierData: 18 } },
    { id: 'bTrialKills', type: 'kills', count: 90, label: '적 90기 처치', reward: { commanderExp: 120, frontierData: 20 } },
  ],
  rewards: { commanderExp: 820, frontierData: 120, firstClearBonus: { commanderExp: 420, frontierData: 80 } },
};

export default mission;
