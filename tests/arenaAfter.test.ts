/** 끝나고 읽는 쪽: 결과 창의 다음 영웅, 멈춤 창의 이 판 낱말, 지난 판의 판 기록 찾기 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLog } from '../src/engine/types';
import { diaryOfLog } from '../src/arena/DiaryCopy';
import { HEROES } from '../src/arena/heroes';
import { nextHeroes } from '../src/arena/summary';
import { splitWords } from '../src/arena/wordorder';
import { WORDS } from '../src/arena/words';

const log = (day: number, c: string, more: Partial<ArenaLog> = {}): ArenaLog => ({ at: `2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`, m: 'm', c, w: true, t: 750, k: 0, d: 0, s: 0, l: 1, ...more });
afterEach(() => vi.unstubAllGlobals());

describe('결과 창에서 바꿔 탈 영웅', () => {
  const known = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
  it('최근에 쓴 차례로 넷이고 방금 쓴 영웅과 지금 없는 영웅은 뺀다', () => {
    const logs = [log(1, 'f'), log(2, 'b'), log(3, 'c'), log(4, 'b'), log(5, 'gone'), log(6, 'd'), log(7, 'e'), log(8, 'a')];
    expect(nextHeroes(logs, ['g'], known, 'a')).toEqual(['e', 'd', 'b', 'c']);
  });
  it('모자라면 즐겨찾기로 채우고, 그래도 모자라면 있는 만큼만 준다', () => {
    expect(nextHeroes([log(1, 'b'), log(2, 'a')], ['a', 'b', 'c'], known, 'a')).toEqual(['b', 'c']);
    expect(nextHeroes([], [], known, 'a')).toEqual([]);
  });
});

describe('이 판에 나오는 낱말', () => {
  const names = Object.values(HEROES).map((h) => h.name), has = (l: Array<[string, string]>, w: string) => l.some((x) => x[0].startsWith(w));
  it('이 판의 영웅 것과 누구에게나 있는 것만 앞에 두고, 하나도 빠뜨리지 않는다', () => {
    const { here, rest } = splitWords(WORDS, names, ['이그나', '벨로']);
    expect(here.length + rest.length).toBe(WORDS.length); expect(here.length).toBeLessThan(WORDS.length / 3);
    expect(has(here, '화상') && has(here, '느려짐') && has(here, '금빛 테')).toBe(true);
  });
  it('임자가 있는 낱말은 그 영웅이 없는 판에서 나머지로 간다', () => {
    const { rest } = splitWords(WORDS, names, ['벨로']);
    for (const w of ['냉기', '화상', '약점', '정전기', '판결']) expect(has(rest, w), w).toBe(true);
  });
});

it('마지막 판의 기록은 영웅·전장·승패·시간이 모두 같은 전적에서만 나온다', () => {
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ head: '벨로, 호라이즌 로드, 승리, 12:30', text: '글' }) });
  expect(diaryOfLog(log(1, 'velo'), '벨로', '호라이즌 로드')).toBe('글');
  expect(diaryOfLog(log(1, 'velo', { w: false }), '벨로', '호라이즌 로드')).toBeNull();
  expect(diaryOfLog(log(1, 'velo', { t: 751 }), '벨로', '호라이즌 로드')).toBeNull();
  expect(diaryOfLog(log(1, 'ion'), '이온', '호라이즌 로드')).toBeNull();
});
