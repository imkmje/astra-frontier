/** 영웅 고르기 화면의 목록: 즐겨찾기, 최근에 한 영웅, 골라 보기. 화면과 떨어진 셈만 둔다 */

export const FAV_KEY = 'astra-arena.favs';
/** 「최근」으로 치는 판 수 */
export const RECENT_GAMES = 6;
/** easy: 처음에 좋은 영웅 (firsts.ts) */
export type RosterView = 'all' | 'recent' | 'fav' | 'easy';

/** 적어 둔 즐겨찾기 글을 읽는다. 지금 없는 영웅과 겹친 이름은 버린다 */
export function parseFavs<K extends string>(raw: string | null, known: readonly K[]): K[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    const out: K[] = [];
    for (const x of v) { const k = known.find((n) => n === x); if (k && !out.includes(k)) out.push(k); }
    return out;
  } catch { return []; }
}

/** 즐겨찾기에 넣거나 뺀다 */
export const toggleFav = <K extends string>(favs: readonly K[], k: K): K[] => (favs.includes(k) ? favs.filter((x) => x !== k) : [...favs, k]);

export const readFavs = <K extends string>(known: readonly K[]): K[] => { try { return parseFavs(localStorage.getItem(FAV_KEY), known); } catch { return []; } };
export const writeFavs = (favs: readonly string[]): void => { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch { /* 이번만 */ } };

/** 가장 최근 n 판에서 쓴 영웅 (최근 것부터, 겹치면 한 번만). 지금 없는 영웅은 뺀다 */
export function recentHeroes<K extends string>(logs: ReadonlyArray<{ at: string; c: string }>, known: readonly K[], n = RECENT_GAMES): K[] {
  const out: K[] = [];
  for (const l of [...logs].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, n)) { const k = known.find((x) => x === l.c); if (k && !out.includes(k)) out.push(k); }
  return out;
}

/** 골라 보기에 따라 보여 줄 영웅. 목록의 차례(keys)는 그대로 둔다 */
export const shownHeroes = <K extends string>(view: Exclude<RosterView, 'easy'>, keys: readonly K[], recent: readonly K[], favs: readonly K[]): K[] => (view === 'all' ? [...keys] : keys.filter((k) => (view === 'recent' ? recent : favs).includes(k)));
