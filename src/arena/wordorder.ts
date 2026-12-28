/** 낱말 풀이의 차례: 이 판에 나온 영웅의 낱말, 누구에게나 있는 낱말, 이 판에 없는 영웅의 낱말 */
export function sortWords(words: ReadonlyArray<[string, string]>, names: string[], here: string[]): Array<[string, string]> {
  const says = (t: string, n: string): boolean => new RegExp(`(^|[^가-힣])${n}(에게|의|가|이|은|는|를|을|와|과)`).test(t);
  const rank = ([, t]: [string, string]): number => { const who = names.filter((n) => says(t, n) || says(t, n.split(' ').pop()!)); return !who.length ? 1 : who.some((n) => here.includes(n)) ? 0 : 2; };
  return words.map((w) => ({ w, r: rank(w) })).sort((x, y) => x.r - y.r).map((x) => x.w);
}
