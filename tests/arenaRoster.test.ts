import { describe, expect, it } from 'vitest';
import { parseFavs, recentHeroes, shownHeroes, toggleFav } from '../src/arena/roster';

const KEYS = ['velo', 'lennox', 'charon', 'ion'] as const;

describe('영웅 고르기: 즐겨찾기', () => {
  it('적어 둔 글에서 지금 있는 영웅만 읽는다', () => {
    expect(parseFavs('["ion","gone","velo","ion",3]', KEYS)).toEqual(['ion', 'velo']);
  });
  it('비었거나 깨진 글은 빈 목록이다', () => {
    expect(parseFavs(null, KEYS)).toEqual([]);
    expect(parseFavs('{"velo":true}', KEYS)).toEqual([]);
    expect(parseFavs('[velo', KEYS)).toEqual([]);
  });
  it('누를 때마다 넣었다 뺀다', () => {
    const a = toggleFav<string>([], 'velo');
    expect(a).toEqual(['velo']);
    expect(toggleFav(toggleFav(a, 'ion'), 'velo')).toEqual(['ion']);
  });
});

describe('영웅 고르기: 최근에 한 영웅', () => {
  const logs = [
    { at: '2026-01-01T00:00:00.000Z', c: 'charon' },
    { at: '2026-01-05T00:00:00.000Z', c: 'velo' },
    { at: '2026-01-03T00:00:00.000Z', c: 'ion' },
    { at: '2026-01-04T00:00:00.000Z', c: 'velo' },
    { at: '2026-01-02T00:00:00.000Z', c: 'lennox' },
  ];
  it('가장 최근 세 판의 영웅을 최근 것부터, 겹치면 한 번만 준다', () => {
    expect(recentHeroes(logs, KEYS, 3)).toEqual(['velo', 'ion']);
    expect(recentHeroes(logs, KEYS, 4)).toEqual(['velo', 'ion', 'lennox']);
  });
  it('판이 없으면 비고, 없는 영웅은 뺀다', () => {
    expect(recentHeroes([], KEYS)).toEqual([]);
    // 없는 영웅으로 한 판도 최근 세 판에 든다. 그 자리를 더 옛 판으로 채우지 않는다
    expect(recentHeroes([{ at: '2026-02-01T00:00:00.000Z', c: 'gone' }, ...logs], KEYS, 3)).toEqual(['velo']);
  });
});

describe('영웅 고르기: 골라 보기', () => {
  it('전체는 모두, 나머지는 목록 차례대로 걸러 준다', () => {
    expect(shownHeroes('all', KEYS, [], [])).toEqual([...KEYS]);
    expect(shownHeroes('recent', KEYS, ['ion', 'velo'], ['charon'])).toEqual(['velo', 'ion']);
    expect(shownHeroes('fav', KEYS, ['ion'], ['charon'])).toEqual(['charon']);
    expect(shownHeroes('fav', KEYS, ['ion'], [])).toEqual([]);
  });
});
