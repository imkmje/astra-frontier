/**
 * 포르타 아스트라: 아레나 — 전장들. 이름은 맵마다 mission.name 에 적는다.
 * 원작의 그림 층(Battle3D)이 읽는 작전 정의 모양을 그대로 빌려 쓴다. 원작 작전 목록에는 넣지 않는다.
 */
import type { MissionDef, Side, Vec2 } from '../engine/types';

/** 고를 수 있는 전장 */
export type MapId = 'horizon' | 'sylvan' | 'glacia' | 'stellar' | 'solis';
export const MAP_W = 3900;
export const CORE_RADIUS = 70;
/** 본진 이름: 밝아 오는 새벽과 떨어지는 해 (외전에서만 쓰는 이름) */
export const BASE_NAME: Record<Side, string> = { player: '데이브레이크', enemy: '나이트폴' };
/** 남은 체력이 이 비율 아래로 내려갈 때마다 본진이 한 단계씩 무너진다 */
export const BASE_BREAKS = [0.7, 0.4, 0.15];
/** 0 온전 · 1 외벽 · 2 탑 · 3 핵 드러남 · 4 함락 */
export const baseStage = (hp: number, max: number): number => (hp <= 0 ? 4 : BASE_BREAKS.filter((k) => hp / max <= k).length);
export const TOWER_NAME = ['바깥 포탑', '안쪽 포탑', '본진 포탑'];
/** 쉼터의 크기: 되살아나고, 귀환하고, 체력을 채우고, 물건을 사는 곳. 본진 건물과 떨어져 있다 */
export const FOUNTAIN_R = 165;
/** 쉼터 한가운데에서 상점과 샘 모형이 선 자리 (FOUNTAIN_R 을 1로, x 는 적 진영 쪽이 +). haven.ts 가 여기에 세운다 */
export const HAVEN_SPOT = { shop: { x: 0.34, y: -0.98 }, spring: { x: -0.45, y: -0.86 } } as const;
/** 앞으로 나아가는 방향 (+1 오른쪽) */
export const dirOf = (side: Side): 1 | -1 => (side === 'player' ? 1 : -1);

/** 풀숲 (타원). 안에 들면 곁의 적에게만 보인다 */
export interface Bush { x: number; y: number; rx: number; ry: number }
/** 괴수 자리. first 처음 나오는 때, again 잡힌 뒤 다시 나오기까지 (초) */
export type CampKind = 'shell' | 'acid' | 'giant';
export interface CampDef { kind: CampKind; pos: Vec2; side: Side | null }
/** 포탑 자리. tier 0 바깥 · 1 안쪽 · 2 본진 앞. road 는 지키는 길 (본진 앞 포탑은 모든 길을 지키므로 없음) */
export interface TowerDef extends Vec2 { tier: number; road?: number }

export interface ArenaMap {
  id: MapId; h: number;
  /** 작은 지도 그림에 쓰는 빛깔: 땅·길·바위·풀숲 */ hues: [string, string, string, string];
  /** 본진이 놓인 높이 */
  mid: number;
  /** 길마다 가운데에서 벌어진 높이. 길이 하나면 [0] */
  roads: number[]; roadName: string[];
  towers: Record<Side, TowerDef[]>; posts: Vec2[]; gate: Vec2; bushes: Bush[]; camps: CampDef[]; mission: MissionDef;
  /** 이 전장에서 균열이 넘치기 시작하는 때(초). 없으면 규칙(modes.ts)에 적힌 때 */ flood?: number;
  /** 별다리가 놓이는 전장만: 장치와 다리 자리 (규칙은 skyway.ts) */ skyway?: SkywayDef;
  /** 거울탑이 선 전장만: 탑 둘과 빛의 길 (규칙은 mirrors.ts) */ mirrors?: MirrorsDef;
}
/** 거울탑: 윗골목과 아랫골목의 탑(at, 둘레 r)과, 탑마다 어느 편이 켰을 때 빛이 지나는 꺾은 선(half: 반폭) */
export interface MirrorsDef { at: [Vec2, Vec2]; r: number; half: number; ways: Record<Side, [Vec2[], Vec2[]]> }
/** 별다리: 가운데 섬의 장치(at, 둘레 r), 양쪽 다리의 네모(half: 반폭), 다리가 놓이지 않은 때·왼쪽·오른쪽 다리가 놓인 때의 작전 (바위와 허공만 다르다) */
export interface SkywayDef { at: Vec2; r: number; spans: Record<Side, { x0: number; x1: number }>; mid: number; half: number; voids: Vec2[][]; open: Record<Side, MissionDef> }

const flip = (x: number) => MAP_W - x;
/** 좌우가 같은 싸움터라 바위도 거울처럼 둔다 */
const mirror = (poly: Vec2[]): Vec2[] => poly.map((v) => ({ x: flip(v.x), y: v.y }));
const both = <T extends { x: number }>(l: T[]): T[] => l.flatMap((b) => [b, { ...b, x: flip(b.x) }]);
/** 길이 본진 앞에서 갈라져 나가는 구간 */
const FORK: [number, number] = [640, 1180];
/** 그 길이 x 에서 지나는 높이 */
const roadAt = (mid: number, off: number, x: number): number => {
  const k = Math.max(0, Math.min(1, (Math.min(x, flip(x)) - FORK[0]) / (FORK[1] - FORK[0])));
  return mid + off * k * k * (3 - 2 * k);
};

function mission(id: string, name: string, briefing: string, h: number, mid: number, biome: 'dusk' | 'grove' | 'floe' | 'skyway' | 'plaza', rocks: Vec2[][], marks: Vec2[] = []): MissionDef {
  return {
    id, name, briefing, order: 0, recommendedLevel: 1,
    startResources: { alloy: 0, ether: 0 }, baseAlloyPerSecond: 0,
    map: {
      width: MAP_W, height: h,
      terrain: { contourSeed: 77, biome, blockers: [...rocks, ...rocks.map(mirror)] },
      points: [
        { id: 'coreBlue', kind: 'playerBase', pos: { x: 250, y: mid }, radius: CORE_RADIUS, label: BASE_NAME.player, hp: 6200, bare: true },
        { id: 'coreRed', kind: 'core', pos: { x: flip(250), y: mid }, radius: CORE_RADIUS, label: BASE_NAME.enemy, hp: 6200, bare: true },
        // 다져진 흙길이 지나는 자리 (그림 층이 여기에는 풀과 바위를 놓지 않는다)
        ...marks.map((pos, i) => ({ id: `mark${i}`, kind: 'defenseLine' as const, pos, radius: 95, label: '', bare: true })),
      ],
      paths: [],
    },
    objectives: [{ id: 'win', type: 'destroy', pointId: 'coreRed', label: '나이트폴 함락' }],
    failConditions: [{ id: 'lose', type: 'protect', pointId: 'coreBlue', label: '데이브레이크 방어' }],
    waves: [], rewards: { commanderExp: 0, frontierData: 0 },
  };
}

/* ───────────── 호라이즌 로드: 길 하나 ───────────── */

/** 외길에서는 셋이 늘 한데 맞붙어, 앞선 편도 본진 포탑까지 가지 못한 채 가운데에서 오래 버틴다. 그래서 균열이 일찍 넘친다: 다 타도 20분 안에 끝나는 때 */
const ONE_ROAD_FLOOD = 960;

const line = (xs: number[], y: number): Record<Side, TowerDef[]> => ({ player: xs.map((x, tier) => ({ x, y, tier, road: tier < 2 ? 0 : undefined })), enemy: xs.map((x, tier) => ({ x: flip(x), y, tier, road: tier < 2 ? 0 : undefined })) });
const HORIZON: ArenaMap = {
  id: 'horizon', hues: ['#7a4532', '#c79a72', '#4a2418', '#d3a85a'], h: 1000, mid: 500, roads: [0], roadName: ['길'], flood: ONE_ROAD_FLOOD,
  towers: line([1500, 1030, 565], 500),
  posts: [800, 1265, 1720].flatMap((x) => [x, flip(x)]).flatMap((x) => [{ x, y: 408 }, { x, y: 592 }]),
  gate: { x: MAP_W / 2, y: 18 },
  bushes: [
    { x: 1290, y: 352, rx: 92, ry: 36 }, { x: 1290, y: 648, rx: 92, ry: 36 }, { x: 1690, y: 215, rx: 84, ry: 40 }, { x: 1690, y: 785, rx: 84, ry: 40 },
    { x: MAP_W / 2, y: 300, rx: 120, ry: 44 }, { x: MAP_W / 2, y: 700, rx: 120, ry: 44 },
    ...[{ x: 1290, y: 352, rx: 92, ry: 36 }, { x: 1290, y: 648, rx: 92, ry: 36 }, { x: 1690, y: 215, rx: 84, ry: 40 }, { x: 1690, y: 785, rx: 84, ry: 40 }].map((b) => ({ ...b, x: flip(b.x) })),
  ],
  camps: [
    { kind: 'shell', pos: { x: 1360, y: 112 }, side: 'player' }, { kind: 'acid', pos: { x: 1360, y: 888 }, side: 'player' },
    { kind: 'shell', pos: { x: flip(1360), y: 112 }, side: 'enemy' }, { kind: 'acid', pos: { x: flip(1360), y: 888 }, side: 'enemy' },
    { kind: 'giant', pos: { x: MAP_W / 2, y: 130 }, side: null },
  ],
  mission: mission('arena_horizonRoad', '호라이즌 로드', '노을 지는 붉은 협곡을 가로질러 두 본진을 잇는 외길', 1000, 500, 'dusk', [
    [{ x: 1180, y: 215 }, { x: 1320, y: 190 }, { x: 1510, y: 210 }, { x: 1550, y: 265 }, { x: 1390, y: 300 }, { x: 1210, y: 285 }],
    [{ x: 1180, y: 785 }, { x: 1320, y: 810 }, { x: 1510, y: 790 }, { x: 1550, y: 735 }, { x: 1390, y: 700 }, { x: 1210, y: 715 }],
    // 본진과 안쪽 포탑 사이의 작은 바위
    [{ x: 700, y: 190 }, { x: 800, y: 160 }, { x: 890, y: 195 }, { x: 860, y: 255 }, { x: 740, y: 260 }],
    [{ x: 700, y: 810 }, { x: 800, y: 840 }, { x: 890, y: 805 }, { x: 860, y: 745 }, { x: 740, y: 740 }],
  ]),
};

/* ───────────── 실반 크로스: 윗길·아랫길과 가운데 숲 ───────────── */

const SM = 825, SOFF = [-425, 425];
const ry = (r: number, x: number) => roadAt(SM, SOFF[r], x);
/** 위아래로 뒤집은 바위 */
const upDown = (poly: Vec2[]): Vec2[] => poly.map((v) => ({ x: v.x, y: 2 * SM - v.y }));
const FOREST: Vec2[][] = [
  // 길과 숲 사이의 바위 언덕. 끊긴 곳으로 드나든다
  [{ x: 1160, y: 590 }, { x: 1290, y: 560 }, { x: 1440, y: 580 }, { x: 1470, y: 640 }, { x: 1330, y: 672 }, { x: 1190, y: 655 }],
  // 길 바깥의 바위
  [{ x: 1180, y: 175 }, { x: 1310, y: 150 }, { x: 1470, y: 172 }, { x: 1500, y: 225 }, { x: 1360, y: 250 }, { x: 1200, y: 238 }],
];
const HEART: Vec2[][] = [
  // 길이 갈라지는 곳과 숲 사이
  [{ x: 880, y: 790 }, { x: 960, y: 760 }, { x: 1040, y: 795 }, { x: 1045, y: 855 }, { x: 960, y: 890 }, { x: 885, y: 860 }],
  // 옛 별문 (왼쪽 절반. 오른쪽은 거울로 채운다)
  [{ x: 1845, y: 722 }, { x: MAP_W / 2 + 4, y: 722 }, { x: MAP_W / 2 + 4, y: 766 }, { x: 1845, y: 766 }],
];
const hill = (side: 1 | -1): TowerDef[] => {
  const X = (x: number) => (side > 0 ? x : flip(x));
  return [...[0, 1].flatMap((road) => [1500, 1080].map((x, tier) => ({ x: X(x), y: ry(road, x), tier, road }))), { x: X(575), y: SM, tier: 2 }];
};
const SYLVAN: ArenaMap = {
  id: 'sylvan', hues: ['#26382c', '#7b7a60', '#14241a', '#4f8a56'], h: 1650, mid: SM, roads: SOFF, roadName: ['윗길', '아랫길'],
  towers: { player: hill(1), enemy: hill(-1) },
  posts: [1290, 1720].flatMap((x) => [x, flip(x)]).flatMap((x) => [0, 1].flatMap((r) => [{ x, y: ry(r, x) - 92 }, { x, y: ry(r, x) + 92 }])),
  gate: { x: MAP_W / 2, y: 748 },
  bushes: [
    ...both([
      { x: 1300, y: 300, rx: 92, ry: 34 }, { x: 1300, y: 1350, rx: 92, ry: 34 },
      { x: 1590, y: 600, rx: 92, ry: 40 }, { x: 1590, y: 1050, rx: 92, ry: 40 },
      { x: 1765, y: 930, rx: 80, ry: 44 },
    ]),
    { x: MAP_W / 2, y: 255, rx: 120, ry: 44 }, { x: MAP_W / 2, y: 1395, rx: 120, ry: 44 }, { x: MAP_W / 2, y: 1095, rx: 110, ry: 40 },
  ],
  camps: [
    { kind: 'shell', pos: { x: 1250, y: SM }, side: 'player' }, { kind: 'acid', pos: { x: 1560, y: SM }, side: 'player' },
    { kind: 'shell', pos: { x: flip(1250), y: SM }, side: 'enemy' }, { kind: 'acid', pos: { x: flip(1560), y: SM }, side: 'enemy' },
    { kind: 'giant', pos: { x: MAP_W / 2, y: 880 }, side: null },
  ],
  mission: mission('arena_sylvanCross', '실반 크로스', '윗길과 아랫길이 깊은 숲을 끼고 도는 두 갈래 싸움터', 1650, SM, 'grove',
    [...FOREST, ...FOREST.map(upDown), ...HEART],
    [0, 1].flatMap((r) => [560, 700, 820, 940, 1060, 1180, 1370, 1560, 1750, 1950].flatMap((x) => (x === MAP_W / 2 ? [x] : [x, flip(x)])).filter((x) => r === 0 || Math.min(x, flip(x)) > 640).map((x) => ({ x, y: ry(r, x) })))),
};

/* ───────────── 글라시아 델타: 눈밭에서 세 갈래로 갈라지는 길 ───────────── */

const GM = 1000, GOFF = [-640, 0, 640];
const gy = (r: number, x: number) => roadAt(GM, GOFF[r], x);
const gUp = (poly: Vec2[]): Vec2[] => poly.map((v) => ({ x: v.x, y: 2 * GM - v.y }));
/** 길마다 포탑이 둘뿐이라 혼자 지키는 길이 많다. 가운뎃길 포탑은 조금 뒤에 있다 */
const delta = (side: 1 | -1): TowerDef[] => {
  const X = (x: number) => (side > 0 ? x : flip(x));
  return [...[0, 1, 2].flatMap((road) => (road === 1 ? [1420, 960] : [1520, 1130]).map((x, tier) => ({ x: X(x), y: gy(road, x), tier, road }))), { x: X(565), y: GM, tier: 2 }];
};
const FLOE: Vec2[][] = [
  // 윗길과 가운뎃길 사이의 얼음 언덕 둘. 끊긴 곳으로 드나든다
  [{ x: 1090, y: 700 }, { x: 1210, y: 665 }, { x: 1340, y: 690 }, { x: 1365, y: 755 }, { x: 1230, y: 790 }, { x: 1105, y: 770 }],
  [{ x: 1610, y: 610 }, { x: 1700, y: 585 }, { x: 1790, y: 612 }, { x: 1800, y: 670 }, { x: 1700, y: 700 }, { x: 1615, y: 672 }],
  // 길 바깥
  [{ x: 1200, y: 150 }, { x: 1330, y: 125 }, { x: 1480, y: 150 }, { x: 1500, y: 200 }, { x: 1360, y: 222 }, { x: 1215, y: 208 }],
];
const GLACIA: ArenaMap = {
  id: 'glacia', hues: ['#7f9dbd', '#55687e', '#3b5470', '#d6ecfa'], h: 2000, mid: GM, roads: GOFF, roadName: ['윗길', '가운뎃길', '아랫길'],
  towers: { player: delta(1), enemy: delta(-1) },
  posts: [1330, 1740].flatMap((x) => [x, flip(x)]).flatMap((x) => [0, 1, 2].flatMap((r) => [{ x, y: gy(r, x) - 92 }, { x, y: gy(r, x) + 92 }])),
  gate: { x: MAP_W / 2, y: 632 },
  bushes: [
    ...both([
      { x: 1330, y: 260, rx: 92, ry: 34 }, { x: 1330, y: 1740, rx: 92, ry: 34 },
      { x: 1500, y: 860, rx: 96, ry: 36 }, { x: 1500, y: 1140, rx: 96, ry: 36 },
      { x: 1690, y: 480, rx: 84, ry: 38 }, { x: 1690, y: 1520, rx: 84, ry: 38 },
    ]),
    { x: MAP_W / 2, y: 850, rx: 110, ry: 38 }, { x: MAP_W / 2, y: 1150, rx: 110, ry: 38 },
  ],
  camps: [
    { kind: 'shell', pos: { x: 1470, y: 660 }, side: 'player' }, { kind: 'acid', pos: { x: 1470, y: 1340 }, side: 'player' },
    { kind: 'shell', pos: { x: flip(1470), y: 660 }, side: 'enemy' }, { kind: 'acid', pos: { x: flip(1470), y: 1340 }, side: 'enemy' },
    { kind: 'giant', pos: { x: MAP_W / 2, y: 748 }, side: null },
  ],
  mission: mission('arena_glaciaDelta', '글라시아 델타', '얼어붙은 벌판에서 길이 셋으로 갈라지는 넓은 싸움터', 2000, GM, 'floe',
    [...FLOE, ...FLOE.map(gUp), [{ x: 1850, y: 606 }, { x: MAP_W / 2 + 4, y: 606 }, { x: MAP_W / 2 + 4, y: 650 }, { x: 1850, y: 650 }]],
    [0, 1, 2].flatMap((r) => [560, 700, 820, 940, 1060, 1180, 1370, 1560, 1750, 1950].flatMap((x) => (x === MAP_W / 2 ? [x] : [x, flip(x)])).filter((x) => r === 1 || Math.min(x, flip(x)) > 640).map((x) => ({ x, y: gy(r, x) })))),
};

/* ───────────── 스텔라 브리지: 허공에 떠 있는 돌길. 본편 17장 「허공의 돌길」(하늘문 회랑)을 바탕으로 했다 ───────────── */

const VM = 800, VOFF = [-400, 400];
const vy = (r: number, x: number) => roadAt(VM, VOFF[r], x);
const vUp = (poly: Vec2[]): Vec2[] => poly.map((v) => ({ x: v.x, y: 2 * VM - v.y }));
const skyTowers = (side: 1 | -1): TowerDef[] => {
  const X = (x: number) => (side > 0 ? x : flip(x));
  return [...[0, 1].flatMap((road) => [1430, 1160].map((x, tier) => ({ x: X(x), y: vy(road, x), tier, road }))), { x: X(575), y: VM, tier: 2 }];
};
/** 다리가 놓이는 자리의 반폭과 양 끝 (왼쪽. 오른쪽은 거울) */
const SPAN = { half: 75, x0: 1235, x1: 1705 };
/** 걸어 들어갈 수 없는 허공. 왼쪽 위만 적고 나머지는 거울로 채운다 */
const VOID: Vec2[][] = [
  // 두 길 사이의 큰 허공 (다리 자리 위쪽)
  [{ x: 1250, y: 590 }, { x: 1330, y: 562 }, { x: 1460, y: 552 }, { x: 1600, y: 560 }, { x: 1690, y: 590 }, { x: 1704, y: 660 }, { x: 1700, y: VM - SPAN.half }, { x: 1240, y: VM - SPAN.half }, { x: 1232, y: 660 }],
  // 돌길이 떨어져 나간 가장자리
  [{ x: 770, y: -30 }, { x: 1010, y: -30 }, { x: 985, y: 96 }, { x: 880, y: 124 }, { x: 800, y: 88 }],
  [{ x: 1560, y: -30 }, { x: 1730, y: -30 }, { x: 1705, y: 62 }, { x: 1610, y: 78 }],
];
/** 섬과 길 사이 (좌우로 하나뿐이라 거울을 만들지 않는다) */
const GULF: Vec2[] = [{ x: 1872, y: 556 }, { x: MAP_W / 2, y: 540 }, { x: flip(1872), y: 556 }, { x: flip(1850), y: 610 }, { x: MAP_W / 2, y: 650 }, { x: 1850, y: 610 }];
const VOIDS: Vec2[][] = [...[...VOID, ...VOID.map(vUp)].flatMap((p) => [p, mirror(p)]), GULF, vUp(GULF)];
/** 다리 밑의 허공. grow: 그림에서는 위아래 허공과 넉넉히 겹쳐야 이은 자리에 땅이 솟지 않는다 */
const deck = (x0: number, x1: number, grow = 2): Vec2[] => [{ x: x0 + 5, y: VM - SPAN.half - grow }, { x: x1 - 5, y: VM - SPAN.half - grow }, { x: x1 - 5, y: VM + SPAN.half + grow }, { x: x0 + 5, y: VM + SPAN.half + grow }];
const SPANS: Record<Side, { x0: number; x1: number }> = { player: { x0: SPAN.x0, x1: SPAN.x1 }, enemy: { x0: flip(SPAN.x1), x1: flip(SPAN.x0) } };
const skyMission = (shut: Side[]): MissionDef => {
  const rocks: Vec2[][] = [[{ x: 1170, y: 150 }, { x: 1300, y: 128 }, { x: 1440, y: 150 }, { x: 1462, y: 206 }, { x: 1330, y: 232 }, { x: 1185, y: 212 }]];
  const m = mission('arena_stellarBridge', '스텔라 브리지', '별이 깔린 허공에 두 길이 떠 있고, 장치를 차지하면 별다리가 놓이는 싸움터', 1600, VM, 'skyway', [...rocks, ...rocks.map(vUp)],
    [...[0, 1].flatMap((r) => [560, 700, 820, 940, 1060, 1180, 1370, 1560, 1750, 1950].flatMap((x) => (x === MAP_W / 2 ? [x] : [x, flip(x)])).filter((x) => r === 0 || Math.min(x, flip(x)) > 640).map((x) => ({ x, y: vy(r, x) }))),
      ...[1140, 1790].flatMap((x) => [x, flip(x)]).map((x) => ({ x, y: VM })), { x: MAP_W / 2, y: VM }]);
  const t = m.map.terrain, solid = t.blockers!;
  return { ...m, map: { ...m.map, terrain: { ...t, solid, chasms: [...VOIDS, ...(['player', 'enemy'] as const).map((s) => deck(SPANS[s].x0, SPANS[s].x1, 62))], doors: (['player', 'enemy'] as const).map((s) => deck(SPANS[s].x0 - 40, SPANS[s].x1 + 40, 5)), blockers: [...solid, ...VOIDS, ...shut.map((s) => deck(SPANS[s].x0, SPANS[s].x1))] } } };
};
const STELLAR: ArenaMap = {
  id: 'stellar', hues: ['#141a3c', '#8d93bb', '#4e5688', '#8a7ad0'], h: 1600, mid: VM, roads: VOFF, roadName: ['윗길', '아랫길'],
  towers: { player: skyTowers(1), enemy: skyTowers(-1) },
  posts: [1290, 1740].flatMap((x) => [x, flip(x)]).flatMap((x) => [0, 1].flatMap((r) => [{ x, y: vy(r, x) - 92 }, { x, y: vy(r, x) + 92 }])),
  gate: { x: MAP_W / 2, y: 18 },
  bushes: [
    ...both([
      { x: 1290, y: 296, rx: 92, ry: 32 }, { x: 1290, y: 1304, rx: 92, ry: 32 }, { x: 1080, y: 660, rx: 84, ry: 38 }, { x: 1080, y: 940, rx: 84, ry: 38 },
      { x: 1782, y: 690, rx: 60, ry: 36 }, { x: 1782, y: 910, rx: 60, ry: 36 },
    ]),
    { x: MAP_W / 2, y: 278, rx: 115, ry: 38 }, { x: MAP_W / 2, y: 1322, rx: 115, ry: 38 },
  ],
  camps: [
    { kind: 'shell', pos: { x: 1520, y: 200 }, side: 'player' }, { kind: 'acid', pos: { x: 1520, y: 1400 }, side: 'player' },
    { kind: 'shell', pos: { x: flip(1520), y: 200 }, side: 'enemy' }, { kind: 'acid', pos: { x: flip(1520), y: 1400 }, side: 'enemy' },
    { kind: 'giant', pos: { x: MAP_W / 2, y: 140 }, side: null },
  ],
  mission: skyMission(['player', 'enemy']),
  skyway: { at: { x: MAP_W / 2, y: VM }, r: 120, spans: SPANS, mid: VM, half: SPAN.half, voids: VOIDS, open: { player: skyMission(['enemy']), enemy: skyMission(['player']) } },
};

/* ───────────── 솔리스 스퀘어: 해가 꺼진 거울 도시의 광장. 본편 18장 「불 꺼진 거울 도시」의 거울탑과 금빛 돌집을 바탕으로 했다 ───────────── */

const QM = 700;
const qUp = (poly: Vec2[]): Vec2[] => poly.map((v) => ({ x: v.x, y: 2 * QM - v.y }));
const lot = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
/** 집이 들어선 구역. 왼쪽 위만 적고 나머지는 거울로 채운다. 큰길(y 700)과 뒷골목(y 340 안팎) 사이, 그리고 뒷골목 바깥 */
const LOTS: Vec2[][] = [
  // 큰길 쪽 세 구역. 사이의 샛길 둘로 뒷골목과 오간다
  lot(745, 432, 950, 562), lot(1090, 418, 1320, 566), lot(1452, 436, 1650, 562),
  // 뒷골목 바깥: 우묵한 자리마다 차양이나 괴수 자리가 있다
  lot(640, -10, 905, 236), lot(905, -10, 1050, 92), lot(1050, -10, 1285, 246), lot(1285, -10, 1490, 56), lot(1490, -10, 1690, 232),
];
const QMIRROR: [Vec2, Vec2] = [{ x: MAP_W / 2, y: 352 }, { x: MAP_W / 2, y: 2 * QM - 352 }];
/** 빛의 길: 탑에서 큰길로 내려와 그 편의 바깥 포탑 앞까지 */
const beamWays = (X: (x: number) => number): [Vec2[], Vec2[]] => QMIRROR.map((m) => [{ ...m }, { x: X(1745), y: QM }, { x: X(1500), y: QM }]) as [Vec2[], Vec2[]];
const SOLIS: ArenaMap = {
  id: 'solis', hues: ['#5a4a34', '#d2b47c', '#8c6a34', '#5f9a84'], h: 1400, mid: QM, roads: [0], roadName: ['큰길'], flood: ONE_ROAD_FLOOD,
  towers: line([1500, 1030, 565], QM),
  posts: [800, 1265, 1720].flatMap((x) => [x, flip(x)]).flatMap((x) => [{ x, y: QM - 100 }, { x, y: QM + 100 }]),
  gate: { x: MAP_W / 2, y: 18 },
  // 숨을 곳은 풀이 아니라 가게 앞의 차양이다 (grass.ts)
  bushes: [
    ...both([
      { x: 978, y: 158, rx: 62, ry: 46 }, { x: 978, y: 2 * QM - 158, rx: 62, ry: 46 }, { x: 1386, y: 500, rx: 50, ry: 52 }, { x: 1386, y: 2 * QM - 500, rx: 50, ry: 52 },
      { x: 1640, y: 282, rx: 84, ry: 36 }, { x: 1640, y: 2 * QM - 282, rx: 84, ry: 36 },
    ]),
    { x: MAP_W / 2, y: 540, rx: 104, ry: 36 }, { x: MAP_W / 2, y: 2 * QM - 540, rx: 104, ry: 36 },
  ],
  camps: [
    { kind: 'shell', pos: { x: 1388, y: 142 }, side: 'player' }, { kind: 'acid', pos: { x: 1388, y: 2 * QM - 142 }, side: 'player' },
    { kind: 'shell', pos: { x: flip(1388), y: 142 }, side: 'enemy' }, { kind: 'acid', pos: { x: flip(1388), y: 2 * QM - 142 }, side: 'enemy' },
    { kind: 'giant', pos: { x: MAP_W / 2, y: 160 }, side: null },
  ],
  mission: mission('arena_solisSquare', '솔리스 스퀘어', '해가 꺼진 거울 도시의 큰길을 따라 싸우며, 뒷골목의 거울탑으로 빛을 끌어오는 싸움터', 1400, QM, 'plaza', [...LOTS, ...LOTS.map(qUp)],
    [560, 700, 820, 940, 1060, 1180, 1370, 1560, 1750, 1950].flatMap((x) => (x === MAP_W / 2 ? [x] : [x, flip(x)])).map((x) => ({ x, y: QM }))),
  mirrors: { at: QMIRROR, r: 115, half: 60, ways: { player: beamWays((x) => x), enemy: beamWays(flip) } },
};

export const MAPS: Record<MapId, ArenaMap> = { horizon: HORIZON, sylvan: SYLVAN, glacia: GLACIA, stellar: STELLAR, solis: SOLIS };
// 그림이 풀숲 앞의 언덕을 낮게 세우도록 풀숲 자리를 함께 넘긴다 (규칙은 읽지 않는다)
for (const m of Object.values(MAPS)) for (const d of [m.mission, ...Object.values(m.skyway?.open ?? {})]) d.map.terrain.covers = m.bushes;
export const MAP_IDS = Object.keys(MAPS) as MapId[];

/* ───────────── 지금 싸우는 전장. 한 화면에 판은 하나뿐이라, 판을 만들 때 여기를 바꾸면 규칙과 그림이 모두 따라온다 ───────────── */

export let MAP: ArenaMap = HORIZON;
export let MAP_H = MAP.h;
export let LANE_Y = MAP.mid;
export let ARENA_MISSION: MissionDef = MAP.mission;
export let CORE_POS: Record<Side, Vec2> = coreOf(MAP);
export let HAVEN_POS: Record<Side, Vec2> = havenOf(MAP);
export let TOWER_POS = MAP.towers;
export let POSTS = MAP.posts;
/** 쉼터에서 몸이 부딪히는 둥근 자리: 상점과 샘. 둘 사이로는 영웅이 지나갈 수 있게 틈을 둔다 */
export let HAVEN_BLOCKS = blocksOf();
/** 옛 별문: 대턱 거수가 여기서 기어 나온다. 거수의 자리는 늘 그 앞이다 */
export let RUIN_GATE = MAP.gate;
export let BUSHES = MAP.bushes;
export let CAMPS = MAP.camps;
/** 기지 핵 자리 */
function coreOf(m: ArenaMap): Record<Side, Vec2> { return { player: { x: 250, y: m.mid }, enemy: { x: MAP_W - 250, y: m.mid } }; }
/** 쉼터 자리: 본진 뒤쪽 위. 본진을 때리는 영웅과 지키는 영웅이 맞붙는 자리에서는 닿지 않는다 */
function havenOf(m: ArenaMap): Record<Side, Vec2> { return { player: { x: 175, y: m.mid - 335 }, enemy: { x: MAP_W - 175, y: m.mid - 335 } }; }
function blocksOf(): Array<{ pos: Vec2; radius: number }> {
  return (['player', 'enemy'] as const).flatMap((s) => { const c = HAVEN_POS[s], d = s === 'player' ? 1 : -1, at = (p: { x: number; y: number }, more = 0): Vec2 => ({ x: c.x + d * p.x * FOUNTAIN_R + more, y: c.y + p.y * FOUNTAIN_R });
    // 글라시아의 상점은 조금 바깥에 서고, 차양이 왼쪽에 붙어 그만큼 넓다
    return [MAP.id === 'glacia' ? { pos: at(HAVEN_SPOT.shop, d * 15 - 8), radius: 50 } : { pos: at(HAVEN_SPOT.shop), radius: 42 }, { pos: at(HAVEN_SPOT.spring), radius: 38 }]; });
}
export function enterMap(id: MapId): void {
  const m = MAP = MAPS[id];
  MAP_H = m.h; LANE_Y = m.mid; ARENA_MISSION = m.mission; CORE_POS = coreOf(m); HAVEN_POS = havenOf(m); HAVEN_BLOCKS = blocksOf(); TOWER_POS = m.towers; POSTS = m.posts; RUIN_GATE = m.gate; BUSHES = m.bushes; CAMPS = m.camps;
}

export const bushAt = (p: Vec2): number => BUSHES.findIndex((b) => ((p.x - b.x) / b.rx) ** 2 + ((p.y - b.y) / b.ry) ** 2 <= 1);
/** 길(번호)이 x 에서 지나는 높이 */
export const laneY = (road: number, x: number): number => roadAt(MAP.mid, MAP.roads[road] ?? 0, x);
/** 이 자리에서 가장 가까운 길 */
export const roadOf = (p: Vec2): number => { let best = 0, d = Infinity; MAP.roads.forEach((_, r) => { const e = Math.abs(laneY(r, p.x) - p.y); if (e < d) { d = e; best = r; } }); return best; };
/** 길 이름을 붙인 포탑 이름: 「윗길 바깥 포탑」 */
export const towerName = (tier: number, road?: number): string => (road !== undefined && MAP.roads.length > 1 ? `${MAP.roadName[road]} ` : '') + TOWER_NAME[tier];
/** 연습 판이 열리는 전장: 별다리와 거울탑을 시험해 볼 수 있는 두 전장만 그대로이고, 나머지는 호라이즌 로드 */
export const drillMap = (id: MapId | undefined): MapId => (id === 'stellar' || id === 'solis' ? id : 'horizon');
/** 별다리가 놓인 쪽에 맞춰 길판을 바꾼다 (null 이면 접혀 있다). 별다리가 없는 전장에서는 부르지 않는다 */
export function openSkyway(end: Side | null): void { ARENA_MISSION = end ? MAP.skyway!.open[end] : MAP.mission; }
