/** 낱말 풀이의 차례: 이 판에 나온 영웅의 낱말, 누구에게나 있는 낱말, 이 판에 없는 영웅의 낱말 */
type Word = [string, string];
const ranked = (words: ReadonlyArray<Word>, names: string[], here: string[]): Array<{ w: Word; r: 0 | 1 | 2 }> => {
  const says = (t: string, n: string): boolean => new RegExp(`(^|[^가-힣])${n}(에게|의|가|이|은|는|를|을|와|과)`).test(t);
  const rank = ([, t]: Word): 0 | 1 | 2 => { const who = names.filter((n) => says(t, n) || says(t, n.split(' ').pop()!)); return !who.length ? 1 : who.some((n) => here.includes(n)) ? 0 : 2; };
  return words.map((w) => ({ w, r: rank(w) })).sort((x, y) => x.r - y.r);
};
export const sortWords = (words: ReadonlyArray<Word>, names: string[], here: string[]): Word[] => ranked(words, names, here).map((x) => x.w);
/** 이 판에 나오는 낱말(here)과 나머지(rest). 누구에게나 있는 낱말은 이 판에도 나오므로 here 에 넣는다 */
export function splitWords(words: ReadonlyArray<Word>, names: string[], here: string[]): { here: Word[]; rest: Word[] } {
  const all = ranked(words, names, here); return { here: all.filter((x) => x.r < 2).map((x) => x.w), rest: all.filter((x) => x.r === 2).map((x) => x.w) };
}
