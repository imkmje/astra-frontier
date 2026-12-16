import { describe, expect, it } from 'vitest';
import { chapterLocked, missionOpen, SIDE_CHAPTER } from '../src/data/chapters';

const ms = [
  { id: 'a1', chapter: 1, order: 1 }, { id: 'a2', chapter: 1, order: 2 },
  { id: 'b1', chapter: 2, order: 3 }, { id: 'b2', chapter: 2, order: 4 },
  { id: 'c1', chapter: 3, order: 5 },
  { id: 's1', chapter: SIDE_CHAPTER, order: 90 },
];
const clearsBy = (done: string[]) => (id: string) => (done.includes(id) ? 1 : 0);

describe('5.12 장 잠금', () => {
  it('1장과 외전은 늘 열려 있다', () => {
    expect(chapterLocked(1, ms, clearsBy([]))).toBe(false);
    expect(chapterLocked(SIDE_CHAPTER, ms, clearsBy([]))).toBe(false);
  });
  it('앞 장 마지막 작전을 깨야 다음 장이 열린다', () => {
    expect(chapterLocked(2, ms, clearsBy(['a1']))).toBe(true);
    expect(chapterLocked(2, ms, clearsBy(['a2']))).toBe(false);
  });
  it('열린 장의 작전은 순서와 상관없이 모두 고를 수 있다', () => {
    const c = clearsBy(['a2']);
    expect(missionOpen(ms[2], ms, c)).toBe(true);
    expect(missionOpen(ms[3], ms, c)).toBe(true);
    expect(missionOpen(ms[4], ms, c)).toBe(false);
  });
  it('이미 작전 하나를 깬 장은 예전 저장이라도 열어 둔다', () => {
    expect(chapterLocked(3, ms, clearsBy(['c1']))).toBe(false);
    expect(missionOpen(ms[4], ms, clearsBy(['c1']))).toBe(true);
  });
});
