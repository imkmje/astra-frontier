/**
 * 영웅 숙련도와 도전 과제. 따로 저장하지 않고 전적(ArenaLog)에서 그때그때 셈한다:
 * 전적이 기기끼리 맞춰지면 숙련도와 과제도 저절로 같아진다. 힘이 세지는 보상은 없다.
 */
import type { ArenaLog } from '../engine/types';
import { CLASS_KEYS } from './classes';
import { HEROES, HERO_KEYS, type ClassKey, type HeroKey } from './heroes';
import { MAPS, MAP_IDS } from './map';
import { RULES } from './modes';

/* ───────────── 숙련도 ───────────── */

const GRADE = { easy: 0.7, normal: 1, firm: 1.15, hard: 1.3 };
/** 관문 돌파의 숙련 점수: 1분에 5점쯤(30분까지), 깬 관문마다 8점, 다 깨면 30점. 같은 시간을 정규전에 쓴 만큼과 비슷하다 */
const gatePoints = (l: ArenaLog): number => Math.min(30, l.t / 60) * 5 + (l.q?.n ?? 0) * 8 + (l.w ? 30 : 0);
/** 한 판에 얻는 숙련 점수. 특별 규칙 판은 짧거나 쉬워서 7할만 준다 */
export const pointsOf = (l: ArenaLog): number => l.r === 'gate' ? Math.round(gatePoints(l) * GRADE[l.g ?? 'normal']) : Math.round((60 + (l.w ? 40 : 0) + Math.min(40, l.k * 3 + l.s * 2)) * GRADE[l.g ?? 'normal'] * (l.r ? 0.7 : 1));
/** 그 단계에 드는 점수. 한 판에 80~130 점쯤 얻는다 */
export const STEPS_AT = [0, 100, 260, 480, 780, 1180, 1700, 2350, 3150, 4100];
export const TOP = STEPS_AT.length;
/** 단계마다 붙는 이름과 빛깔 */
export const TIERS: Array<{ from: number; name: string; color: string }> = [
  { from: 1, name: '견습', color: '#9aa0a6' }, { from: 3, name: '숙련', color: '#c98a55' }, { from: 5, name: '정예', color: '#c8d3dc' }, { from: 7, name: '명장', color: '#f0c052' }, { from: 10, name: '전설', color: '#7fe3ff' },
];
export interface Mastery { points: number; step: number; tier: (typeof TIERS)[number]; /** 이 단계에서 채운 만큼 0~1 */ fill: number; /** 다음 단계까지 남은 점수 (끝이면 0) */ left: number; /** 영웅 과제를 모두 이루었나: 단계 이름 곁에 별이 붙는다 */ crown?: boolean }
export function masteryFrom(points: number): Mastery {
  let step = 1; while (step < TOP && points >= STEPS_AT[step]) step++;
  const lo = STEPS_AT[step - 1], hi = STEPS_AT[step] ?? lo;
  return { points, step, tier: [...TIERS].reverse().find((t) => step >= t.from)!, fill: step >= TOP ? 1 : (points - lo) / (hi - lo), left: step >= TOP ? 0 : hi - points };
}
export const masteryOf = (logs: ArenaLog[], hero: string): Mastery => { const m = masteryFrom(logs.reduce((n, l) => n + (l.c === hero ? pointsOf(l) : 0), 0)); return m.points > 0 && tasksDone(logs, hero) >= TASKS ? { ...m, crown: true } : m; };

/* ───────────── 도전 과제 ───────────── */

/** 판 안에서만 알 수 있어 전적에 따로 적는 것 */
export type Feat = 'first' | 'double' | 'triple' | 'giant' | 'called' | 'brink' | 'full';
export const FEATS: Feat[] = ['first', 'double', 'triple', 'giant', 'called', 'brink', 'full'];

export interface Challenge { id: string; name: string; note: string; goal: number; /** 지금까지 한 만큼 */ have: (logs: ArenaLog[]) => number }
const wins = (logs: ArenaLog[]): ArenaLog[] => logs.filter((l) => l.w);
const gateWins = (logs: ArenaLog[]): ArenaLog[] => logs.filter((l) => l.r === 'gate' && l.w);
const kinds = (logs: ArenaLog[]): number => new Set(logs.map((l) => l.c).filter((c) => HEROES[c as HeroKey])).size;
const once = (f: (l: ArenaLog) => boolean) => (logs: ArenaLog[]): number => (logs.some(f) ? 1 : 0);
const most = (f: (l: ArenaLog) => number) => (logs: ArenaLog[]): number => logs.reduce((n, l) => Math.max(n, f(l)), 0);
const feat = (k: Feat) => once((l) => !!l.x?.includes(k));
/** 가장 길게 이어 이긴 판 수 */
const streak = (logs: ArenaLog[]): number => { let n = 0, top = 0; for (const l of [...logs].sort((a, b) => (a.at < b.at ? -1 : 1))) { n = l.w ? n + 1 : 0; top = Math.max(top, n); } return top; };
const classWins = (logs: ArenaLog[]): number => new Set(wins(logs).map((l) => HEROES[l.c as HeroKey]?.cls).filter((c): c is ClassKey => !!c)).size;

const LIST: Challenge[] = [
  { id: 'win1', name: '첫 승리', note: '한 판을 이깁니다.', goal: 1, have: (l) => wins(l).length },
  { id: 'win10', name: '손에 익은 전장', note: '열 판을 이깁니다.', goal: 10, have: (l) => wins(l).length },
  { id: 'win50', name: '나이트폴의 악몽', note: '쉰 판을 이깁니다.', goal: 50, have: (l) => wins(l).length },
  { id: 'row3', name: '기세를 탔다', note: '세 판을 이어서 이깁니다.', goal: 3, have: streak },
  { id: 'row7', name: '멈추지 않는다', note: '일곱 판을 이어서 이깁니다.', goal: 7, have: streak },
  { id: 'hard1', name: '어려움을 넘다', note: '어려움에서 이깁니다.', goal: 1, have: (l) => wins(l).filter((x) => x.g === 'hard').length },
  { id: 'hard10', name: '어려움이 익숙하다', note: '어려움에서 열 번 이깁니다.', goal: 10, have: (l) => wins(l).filter((x) => x.g === 'hard').length },
  { id: 'maps', name: '길을 가리지 않는다', note: '서로 다른 전장 둘에서 이깁니다.', goal: 2, have: (l) => new Set(wins(l).map((x) => x.m).filter((m) => MAP_IDS.some((k) => MAPS[k].mission.id === m))).size },
  { id: 'hero5', name: '여러 사령관', note: '서로 다른 영웅 다섯으로 이깁니다.', goal: 5, have: (l) => kinds(wins(l)) },
  { id: 'heroAll', name: '모두의 사령관', note: '모든 영웅으로 한 번씩 이깁니다.', goal: HERO_KEYS.length, have: (l) => kinds(wins(l)) },
  { id: 'classes', name: '병과를 가리지 않는다', note: '모든 병과로 한 번씩 이깁니다.', goal: CLASS_KEYS.length, have: classWins },
  { id: 'quick', name: '빠른 결판', note: '9분 안에 이깁니다.', goal: 1, have: once((l) => l.w && l.t < 540) },
  { id: 'alive', name: '흠집 하나 없이', note: '한 번도 쓰러지지 않고 이깁니다.', goal: 1, have: once((l) => l.w && l.d === 0) },
  { id: 'kill10', name: '전장의 주인', note: '한 판에 적 영웅을 열 번 쓰러뜨립니다.', goal: 10, have: most((l) => l.k) },
  { id: 'help10', name: '든든한 동료', note: '한 판에 도움을 열 번 합니다.', goal: 10, have: most((l) => l.s) },
  { id: 'first', name: '먼저 한 방', note: '판의 첫 처치를 합니다.', goal: 1, have: feat('first') },
  { id: 'double', name: '한꺼번에 둘', note: '10초 안에 적 영웅 둘을 쓰러뜨립니다.', goal: 1, have: feat('double') },
  { id: 'triple', name: '모두 쓸어 담다', note: '10초마다 이어서 적 영웅 셋을 쓰러뜨립니다.', goal: 1, have: feat('triple') },
  { id: 'giant', name: '거수 사냥꾼', note: '대턱 거수의 마지막 한 방을 넣습니다.', goal: 1, have: feat('giant') },
  { id: 'called', name: '부르면 온다', note: '「거수 잡자」 신호를 보내고 우리 편이 대턱 거수를 쓰러뜨립니다.', goal: 1, have: feat('called') },
  { id: 'brink', name: '벼랑 끝에서', note: '우리 본진 체력이 30% 아래로 떨어진 판을 이깁니다.', goal: 1, have: feat('brink') },
  { id: 'full', name: '빈틈없는 가방', note: '가방 여섯 칸을 모두 완성품으로 채웁니다.', goal: 1, have: feat('full') },
  { id: 'step5', name: '정예 사령관', note: '한 영웅의 숙련도를 5단계로 올립니다.', goal: 5, have: (l) => l.length && Math.max(1, ...HERO_KEYS.map((k) => masteryOf(l, k).step)) },
  { id: 'step10', name: '전설이 된 이름', note: '한 영웅의 숙련도를 10단계로 올립니다.', goal: 10, have: (l) => l.length && Math.max(1, ...HERO_KEYS.map((k) => masteryOf(l, k).step)) },
  { id: 'maps3', name: '모든 전장', note: '모든 전장에서 한 번씩 이깁니다.', goal: MAP_IDS.length, have: (l) => new Set(wins(l).map((x) => x.m).filter((m) => MAP_IDS.some((k) => MAPS[k].mission.id === m))).size },
  { id: 'rules', name: '규칙이 바뀌어도', note: '번개전, 스킬 폭풍, 결투에서 한 번씩 이깁니다.', goal: 3, have: (l) => new Set(wins(l).map((x) => x.r).filter((r) => r && r !== 'std' && r !== 'gate' && r in RULES)).size },
  { id: 'gate', name: '관문을 넘어', note: '관문 돌파에서 관문 다섯을 모두 깹니다.', goal: 1, have: (l) => gateWins(l).length },
  { id: 'gateHeroes', name: '누가 가도 열린다', note: '관문 돌파를 서로 다른 영웅 다섯으로 모두 깹니다.', goal: 5, have: (l) => kinds(gateWins(l)) },
  { id: 'gateDays', name: '날마다 새 관문', note: '「오늘의 관문」에 서로 다른 사흘에 도전합니다.', goal: 3, have: (l) => new Set(l.filter((x) => x.r === 'gate').map((x) => x.q?.day).filter(Boolean)).size },
];
/** 특별 규칙 판도 세는 과제. 나머지는 정규전만 센다: 규칙이 달라 처치나 시간이 쉬워질 수 있다 */
const ANY = new Set(['rules', 'step5', 'step10', 'gate', 'gateHeroes', 'gateDays']);
export const CHALLENGES: Challenge[] = LIST.map((c) => (ANY.has(c.id) ? c : { ...c, have: (l) => c.have(l.filter((x) => !x.r)) }));
export const doneIds = (logs: ArenaLog[]): Set<string> => new Set(CHALLENGES.filter((c) => c.have(logs) >= c.goal).map((c) => c.id));

/* ───────────── 영웅 과제 ───────────── */

/** 전적에 적힌 판 끝의 수치 (ArenaLog.n). 이 칸이 생기기 전의 판은 0 으로 본다 */
const num = (i: number) => (l: ArenaLog): number => l.n?.[i] ?? 0;
const troops = num(0), dealt = num(1), taken = num(2);
const count = (f: (l: ArenaLog) => boolean) => (logs: ArenaLog[]): number => logs.filter(f).length;
/** 「조금 어려움」과 그 위 */
const TOUGH = new Set(['firm', 'hard']);
/** 목표 수치. 컴퓨터끼리 붙인 보통 난이도 150판에서 그 병과 영웅 셋 가운데 하나쯤이 닿는 값으로 잡았다 (2026-12) */
export const TASK_GOAL = { lead: 33000, fire: 38000, troops: 65, aid: 11, part: 17, kills: 8, soak: 60000, wall: 15000, wallFalls: 2, care: 10, safeFalls: 3 } as const;
const G = TASK_GOAL, big = (n: number): string => n.toLocaleString('ko-KR');
/** 어느 영웅이나 받는 과제 둘 */
const SHARED: Challenge[] = [
  { id: 'win3', name: '손에 익히기', note: '이 영웅으로 세 번 이깁니다.', goal: 3, have: count((l) => l.w) },
  { id: 'tough', name: '한 단계 위에서', note: '이 영웅으로 「조금 어려움」이나 「어려움」에서 이깁니다.', goal: 1, have: once((l) => l.w && TOUGH.has(l.g ?? 'normal')) },
];
/** 병과마다 다른 과제 둘: 그 병과가 싸움에서 맡는 몫을 잰다 */
const BY_CLASS: Record<ClassKey, [Challenge, Challenge]> = {
  vanguard: [
    { id: 'open', name: '싸움을 여는 손', note: '판의 첫 처치를 합니다.', goal: 1, have: feat('first') },
    { id: 'lead', name: '앞장선 칼날', note: `한 판에 적 영웅에게 피해를 ${big(G.lead)} 줍니다.`, goal: G.lead, have: most(dealt) },
  ],
  marksman: [
    { id: 'fire', name: '끊이지 않는 사격', note: `한 판에 적 영웅에게 피해를 ${big(G.fire)} 줍니다.`, goal: G.fire, have: most(dealt) },
    { id: 'troops', name: '놓치지 않는 막타', note: `한 판에 병사 ${G.troops}기의 마지막 한 방을 넣습니다.`, goal: G.troops, have: most(troops) },
  ],
  controller: [
    { id: 'aid', name: '발을 묶어 돕는다', note: `한 판에 도움을 ${G.aid}번 합니다.`, goal: G.aid, have: most((l) => l.s) },
    { id: 'part', name: '흐름을 쥔 판', note: `처치와 도움을 합쳐 ${G.part}번 하고 이깁니다.`, goal: G.part, have: most((l) => (l.w ? l.k + l.s : 0)) },
  ],
  hunter: [
    { id: 'kills', name: '끝까지 쫓는다', note: `한 판에 적 영웅을 ${G.kills}번 쓰러뜨립니다.`, goal: G.kills, have: most((l) => l.k) },
    { id: 'pair', name: '잇따른 마무리', note: '10초 안에 적 영웅 둘을 쓰러뜨립니다.', goal: 1, have: feat('double') },
  ],
  bulwark: [
    { id: 'soak', name: '대신 맞는 벽', note: `한 판에 피해를 ${big(G.soak)} 받아 냅니다.`, goal: G.soak, have: most(taken) },
    { id: 'wall', name: '무너지지 않는 벽', note: `피해를 ${big(G.wall)} 이상 받고도 ${G.wallFalls}번 이하로 쓰러집니다.`, goal: 1, have: once((l) => taken(l) >= G.wall && l.d <= G.wallFalls) },
  ],
  support: [
    { id: 'care', name: '곁을 지키는 손', note: `한 판에 도움을 ${G.care}번 합니다.`, goal: G.care, have: most((l) => l.s) },
    { id: 'safe', name: '끝까지 곁에', note: `${G.safeFalls}번 이하로 쓰러지고 이깁니다.`, goal: 1, have: once((l) => l.w && l.d <= G.safeFalls) },
  ],
};
export const TASKS = SHARED.length + 2;
/** 그 영웅의 과제 넷. 그 영웅으로 한 정규전만 센다 (특별 규칙과 관문은 판이 짧거나 쉬워 수치가 다르다) */
export function tasksOf(hero: string): Challenge[] {
  const cls = HEROES[hero as HeroKey]?.cls; if (!cls) return [];
  return [...SHARED, ...BY_CLASS[cls]].map((c) => ({ ...c, have: (l) => c.have(l.filter((x) => x.c === hero && !x.r)) }));
}
export interface TaskRow { task: Challenge; have: number; ok: boolean }
export const taskRows = (logs: ArenaLog[], hero: string): TaskRow[] => { const mine = logs.filter((l) => l.c === hero); return tasksOf(hero).map((task) => { const have = Math.min(task.goal, task.have(mine)); return { task, have, ok: have >= task.goal }; }); };
export const tasksDone = (logs: ArenaLog[], hero: string): number => taskRows(logs, hero).filter((r) => r.ok).length;
/** 과제의 수를 읽기 좋게: 12,400 / 20,000 */
export const taskCount = (r: TaskRow): string => `${big(r.have)} / ${big(r.task.goal)}`;

/** 이 판으로 새로 이룬 과제와 숙련도의 앞뒤 */
export function gainOf(before: ArenaLog[], log: ArenaLog): { fresh: Challenge[]; /** 이 판으로 새로 이룬 영웅 과제 */ tasks: Challenge[]; from: Mastery; to: Mastery; got: number } {
  const old = doneIds(before), now = doneIds([log, ...before]), was = taskRows(before, log.c);
  return { fresh: CHALLENGES.filter((c) => now.has(c.id) && !old.has(c.id)), tasks: taskRows([log, ...before], log.c).filter((r, i) => r.ok && !was[i].ok).map((r) => r.task), from: masteryOf(before, log.c), to: masteryOf([log, ...before], log.c), got: pointsOf(log) };
}
