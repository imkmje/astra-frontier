import { describe, expect, it } from 'vitest';
import { outerArcs, type Arc } from '../src/engine/auraRings';

const len = (l: Arc[]) => l.reduce((s, a) => s + (a.a1 - a.a0), 0);
describe('5.97 오라 범위 테두리', () => {
  it('혼자면 온전한 원, 멀리 떨어진 둘은 원 둘', () => {
    expect(len(outerArcs([{ x: 0, y: 0, r: 100 }]))).toBeCloseTo(Math.PI * 2);
    expect(len(outerArcs([{ x: 0, y: 0, r: 100 }, { x: 500, y: 0, r: 100 }]))).toBeCloseTo(Math.PI * 4);
  });
  it('겹친 부분의 선은 지운다', () => {
    const l = len(outerArcs([{ x: 0, y: 0, r: 100 }, { x: 100, y: 0, r: 100 }]));
    expect(l).toBeGreaterThan(Math.PI * 2.4); expect(l).toBeLessThan(Math.PI * 2.95); // 이론값 8π/3
  });
  it('같은 자리에 모인 여러 기는 원 하나', () => {
    expect(len(outerArcs([0, 1, 2, 3].map((i) => ({ x: i, y: 0, r: 100 }))))).toBeCloseTo(Math.PI * 2, 0);
  });
  it('큰 원 안에 든 작은 원은 보이지 않는다', () => {
    expect(outerArcs([{ x: 0, y: 0, r: 200 }, { x: 20, y: 0, r: 50 }])).toHaveLength(1);
  });
});
