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
export interface Mastery { points: number; step: number; tier: (typeof TIERS)[number]; /** 이 단계에서 채운 만큼 0~1 */ fill: number; /** 다음 단계까지 남은 점수 (끝이면 0) */ left: number }
export function masteryFrom(points: number): Mastery {
  let step = 1; while (step < TOP && points >= STEPS_AT[step]) step++;
  const lo = STEPS_AT[step - 1], hi = STEPS_AT[step] ?? lo;
  return { points, step, tier: [...TIERS].reverse().find((t) => step >= t.from)!, fill: step >= TOP ? 1 : (points - lo) / (hi - lo), left: step >= TOP ? 0 : hi - points };
}
export const masteryOf = (logs: ArenaLog[], hero: string): Mastery => masteryFrom(logs.reduce((n, l) => n + (l.c === hero ? pointsOf(l) : 0), 0));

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
  { id: 'called', name: '부르면 온다', note: '거수 잡자 신호를 보내고 우리 편이 대턱 거수를 쓰러뜨립니다.', goal: 1, have: feat('called') },
  { id: 'brink', name: '벼랑 끝에서', note: '우리 본진 체력이 30% 아래로 떨어진 판을 이깁니다.', goal: 1, have: feat('brink') },
  { id: 'full', name: '빈틈없는 가방', note: '가방 여섯 칸을 모두 완성품으로 채웁니다.', goal: 1, have: feat('full') },
  { id: 'step5', name: '정예 사령관', note: '한 영웅의 숙련도를 5단계로 올립니다.', goal: 5, have: (l) => Math.max(1, ...HERO_KEYS.map((k) => masteryOf(l, k).step)) },
  { id: 'step10', name: '전설이 된 이름', note: '한 영웅의 숙련도를 10단계로 올립니다.', goal: 10, have: (l) => Math.max(1, ...HERO_KEYS.map((k) => masteryOf(l, k).step)) },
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
/** 이 판으로 새로 이룬 과제와 숙련도의 앞뒤 */
export function gainOf(before: ArenaLog[], log: ArenaLog): { fresh: Challenge[]; from: Mastery; to: Mastery; got: number } {
  const old = doneIds(before), now = doneIds([log, ...before]);
  return { fresh: CHALLENGES.filter((c) => now.has(c.id) && !old.has(c.id)), from: masteryOf(before, log.c), to: masteryOf([log, ...before], log.c), got: pointsOf(log) };
}
