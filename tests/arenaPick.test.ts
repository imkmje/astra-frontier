import { describe, expect, it } from 'vitest';
import { bodyDist } from '../src/arena/pick';
describe('마우스로 적 누르기', () => {
  const foot = { x: 100, y: 200 }, head = { x: 100, y: 100 };
  it('발끝부터 머리까지 몸 어디를 눌러도 눌린다', () => { for (const y of [225, 200, 150, 100, 75]) expect(bodyDist({ x: 110, y }, foot, head, 34), `${y}`).toBeLessThan(1); });
  it('몸에서 벗어나면 눌리지 않고, 둘이 겹치면 가까운 몸이 이긴다', () => { expect(bodyDist({ x: 140, y: 150 }, foot, head, 34)).toBeGreaterThan(1); expect(bodyDist({ x: 100, y: 60 }, foot, head, 34)).toBeGreaterThan(1); const o = { x: 130, y: 200 }, p = { x: 130, y: 100 }, m = { x: 118, y: 140 }; expect(bodyDist(m, o, p, 34)).toBeLessThan(bodyDist(m, foot, head, 34)); });
});
