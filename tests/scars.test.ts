import { describe, expect, it } from 'vitest';
import { stampOf } from '../src/render3d/scars';

describe('5.81 전투 흔적', () => {
  it('공중에서 터진 것과 아주 작은 폭발은 땅에 자국을 남기지 않는다', () => {
    expect(stampOf(0, 0, 1, 6)).toBeNull();
    expect(stampOf(0, 0, 0.2, 0)).toBeNull();
  });
  it('작은 폭발은 그을리기만 하고, 큰 폭발은 땅이 파인다', () => {
    const a = stampOf(0, 0, 0.6, 0)!, b = stampOf(0, 0, 2.2, 0)!;
    expect(a.soot).toBeGreaterThan(0); expect(a.pit).toBe(0);
    expect(b.pit).toBeGreaterThan(0.4); expect(b.r).toBeGreaterThan(a.r); expect(b.soot).toBeGreaterThan(a.soot);
  });
  it('아무리 큰 폭발도 자국 크기에 끝이 있다', () => {
    expect(stampOf(0, 0, 50, 0)!.r).toBeLessThan(12);
  });
});
