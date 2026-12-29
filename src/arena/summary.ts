/** 전적의 셈: 판 수와 승률, 최근 열 판, 평균, 많이 쓴 영웅. 관문 돌파의 줄은 넣지 않는다 */
import type { ArenaLog } from '../engine/types';
import { arenaTally, isGateLog } from '../store/arenaRecords';
import { recentHeroes } from './roster';

export const RECENT = 10, TOP_HEROES = 3;
export interface Summary {
  n: number; w: number;
  /** 최근 판부터 */
  recent: ArenaLog[];
  /** 한 판 평균 처치 · 쓰러짐 · 도움 */
  k: number; d: number; s: number;
  /** 많이 쓴 차례. 판 수가 같으면 많이 이긴 영웅, 그것도 같으면 요즘 쓴 영웅이 앞 */
  heroes: Array<{ c: string; n: number; w: number }>;
}
export const rate = (w: number, n: number): number => (n ? Math.round(w / n * 100) : 0);

export function summaryOf(all: ArenaLog[]): Summary | null {
  const logs = all.filter((l) => !isGateLog(l)).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)), n = logs.length;
  if (!n) return null;
  const tally = arenaTally(logs), avg = (f: (l: ArenaLog) => number) => logs.reduce((t, l) => t + f(l), 0) / n;
  const heroes = [...tally].filter(([c]) => c).map(([c, x]) => ({ c, ...x })).sort((a, b) => b.n - a.n || b.w - a.w); // 표는 최근 판부터 쌓였고 차례 맞추기는 같은 값의 앞뒤를 지킨다
  return { n, w: tally.get('')!.w, recent: logs.slice(0, RECENT), k: avg((l) => l.k), d: avg((l) => l.d), s: avg((l) => l.s), heroes: heroes.slice(0, TOP_HEROES) };
}

/** 결과 창에서 바로 바꿔 탈 영웅: 최근에 쓴 차례로 n 명, 모자라면 즐겨찾기로 채운다. 방금 쓴 영웅(now)은 뺀다 */
export function nextHeroes<K extends string>(logs: ArenaLog[], favs: readonly K[], known: readonly K[], now: K, n = 4): K[] {
  return [...new Set([...recentHeroes(logs, known, logs.length), ...favs])].filter((k) => k !== now).slice(0, n);
}
