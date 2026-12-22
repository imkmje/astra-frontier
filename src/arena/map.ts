/**
 * 포르타 아스트라: 아레나 — 전장(1단계: 길 하나). 맵이 늘면 이름은 맵마다 name 에 적는다.
 * 원작의 그림 층(Battle3D)이 읽는 작전 정의 모양을 그대로 빌려 쓴다. 원작 작전 목록에는 넣지 않는다.
 */
import type { MissionDef, Side, Vec2 } from '../engine/types';

export const MAP_W = 3900;
export const MAP_H = 1000;
export const LANE_Y = 500;
/** 기지 핵 자리 */
export const CORE_POS: Record<Side, Vec2> = { player: { x: 250, y: LANE_Y }, enemy: { x: MAP_W - 250, y: LANE_Y } };
export const CORE_RADIUS = 70;
/** 본진 이름: 밝아 오는 새벽과 떨어지는 해 (외전에서만 쓰는 이름) */
export const BASE_NAME: Record<Side, string> = { player: '데이브레이크', enemy: '나이트폴' };
/** 남은 체력이 이 비율 아래로 내려갈 때마다 본진이 한 단계씩 무너진다 */
export const BASE_BREAKS = [0.7, 0.4, 0.15];
/** 0 온전 · 1 외벽 · 2 탑 · 3 핵 드러남 · 4 함락 */
export const baseStage = (hp: number, max: number): number => (hp <= 0 ? 4 : BASE_BREAKS.filter((k) => hp / max <= k).length);
/** 포탑 자리: [바깥, 안쪽, 본진 앞] */
const HALF_TOWER = [1500, 1030, 565];
export const TOWER_POS: Record<Side, Vec2[]> = { player: HALF_TOWER.map((x) => ({ x, y: LANE_Y })), enemy: HALF_TOWER.map((x) => ({ x: MAP_W - x, y: LANE_Y })) };
export const TOWER_NAME = ['바깥 포탑', '안쪽 포탑', '본진 포탑'];
/** 길가의 등불 기둥 (몸으로 뚫고 지나가지 못한다) */
export const POSTS: Vec2[] = [800, 1265, 1720].flatMap((x) => [x, MAP_W - x]).flatMap((x) => [{ x, y: LANE_Y - 92 }, { x, y: LANE_Y + 92 }]);
/** 옛 별문: 한복판 북쪽, 거수의 굴 뒤에 무너져 있다 (장식) */
export const RUIN_GATE: Vec2 = { x: MAP_W / 2, y: 18 };
/** 회복 샘: 기지 핵 둘레 */
export const FOUNTAIN_R = 260;
/** 앞으로 나아가는 방향 (+1 오른쪽) */
export const dirOf = (side: Side): 1 | -1 => (side === 'player' ? 1 : -1);

/** 좌우가 같은 싸움터라 바위도 거울처럼 둔다 */
const mirror = (poly: Vec2[]): Vec2[] => poly.map((v) => ({ x: MAP_W - v.x, y: v.y }));
const HALF: Vec2[][] = [
  [{ x: 1180, y: 215 }, { x: 1320, y: 190 }, { x: 1510, y: 210 }, { x: 1550, y: 265 }, { x: 1390, y: 300 }, { x: 1210, y: 285 }],
  [{ x: 1180, y: 785 }, { x: 1320, y: 810 }, { x: 1510, y: 790 }, { x: 1550, y: 735 }, { x: 1390, y: 700 }, { x: 1210, y: 715 }],
  // 본진과 안쪽 포탑 사이의 작은 바위
  [{ x: 700, y: 190 }, { x: 800, y: 160 }, { x: 890, y: 195 }, { x: 860, y: 255 }, { x: 740, y: 260 }],
  [{ x: 700, y: 810 }, { x: 800, y: 840 }, { x: 890, y: 805 }, { x: 860, y: 745 }, { x: 740, y: 740 }],
];

/** 풀숲 (타원). 안에 들면 곁의 적에게만 보인다 */
export interface Bush { x: number; y: number; rx: number; ry: number }
const HALF_BUSH: Bush[] = [{ x: 1290, y: 352, rx: 92, ry: 36 }, { x: 1290, y: 648, rx: 92, ry: 36 }, { x: 1690, y: 215, rx: 84, ry: 40 }, { x: 1690, y: 785, rx: 84, ry: 40 }];
export const BUSHES: Bush[] = [...HALF_BUSH, { x: MAP_W / 2, y: 300, rx: 120, ry: 44 }, { x: MAP_W / 2, y: 700, rx: 120, ry: 44 }, ...HALF_BUSH.map((b) => ({ ...b, x: MAP_W - b.x }))];
export const bushAt = (p: Vec2): number => BUSHES.findIndex((b) => ((p.x - b.x) / b.rx) ** 2 + ((p.y - b.y) / b.ry) ** 2 <= 1);

/** 괴수 자리. first 처음 나오는 때, again 잡힌 뒤 다시 나오기까지 (초) */
export type CampKind = 'shell' | 'acid' | 'giant';
export interface CampDef { kind: CampKind; pos: Vec2; side: Side | null }
export const CAMPS: CampDef[] = [
  { kind: 'shell', pos: { x: 1360, y: 112 }, side: 'player' }, { kind: 'acid', pos: { x: 1360, y: 888 }, side: 'player' },
  { kind: 'shell', pos: { x: MAP_W - 1360, y: 112 }, side: 'enemy' }, { kind: 'acid', pos: { x: MAP_W - 1360, y: 888 }, side: 'enemy' },
  { kind: 'giant', pos: { x: MAP_W / 2, y: 130 }, side: null },
];

export const ARENA_MISSION: MissionDef = {
  id: 'arena_horizonRoad',
  name: '호라이즌 로드',
  briefing: '동트는 데이브레이크와 해 지는 나이트폴을 잇는 외길',
  order: 0,
  recommendedLevel: 1,
  startResources: { alloy: 0, ether: 0 },
  baseAlloyPerSecond: 0,
  map: {
    width: MAP_W, height: MAP_H,
    terrain: { contourSeed: 77, biome: 'steppe', blockers: [...HALF, ...HALF.map(mirror)] },
    points: [
      { id: 'coreBlue', kind: 'playerBase', pos: CORE_POS.player, radius: CORE_RADIUS, label: BASE_NAME.player, hp: 3800, bare: true },
      { id: 'coreRed', kind: 'core', pos: CORE_POS.enemy, radius: CORE_RADIUS, label: BASE_NAME.enemy, hp: 3800, bare: true },
    ],
    paths: [],
  },
  objectives: [{ id: 'win', type: 'destroy', pointId: 'coreRed', label: '나이트폴 함락' }],
  failConditions: [{ id: 'lose', type: 'protect', pointId: 'coreBlue', label: '데이브레이크 방어' }],
  waves: [],
  rewards: { commanderExp: 0, frontierData: 0 },
};
