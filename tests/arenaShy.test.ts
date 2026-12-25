import { describe, expect, it } from 'vitest';
import { shy, type Rect } from '../src/arena/shy';

const card: Rect = { x0: 762, y0: 138, x1: 1012, y1: 304 };
const hits = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

describe('아레나: 괴수 이름표는 안내 카드를 비켜 선다', () => {
  it('카드가 없거나 멀면 제자리에 둔다', () => {
    const r = { x0: 300, y0: 150, x1: 600, y1: 190 };
    expect(shy(r, null, 460)).toEqual({ dx: 0, dy: 0 }); expect(shy(r, card, 460)).toEqual({ dx: 0, dy: 0 });
  });
  it('어디에 떠도 옮긴 뒤에는 카드와 겹치지 않고 화면 왼쪽을 벗어나지 않는다', () => {
    for (let x = 500; x < 1100; x += 7) for (let y = 60; y < 400; y += 9) {
      const r = { x0: x - 165, y0: y - 38, x1: x + 165, y1: y }, o = shy(r, card, 460);
      const m = { x0: r.x0 + o.dx, x1: r.x1 + o.dx, y0: r.y0 + o.dy, y1: r.y1 + o.dy };
      expect(hits(m, card), `${x},${y}`).toBe(false); expect(m.x0).toBeGreaterThan(0); expect(o.dx <= 0 && o.dy >= 0).toBe(true);
    }
  });
  it('조금 내려가면 되는 때는 왼쪽으로 멀리 보내지 않는다', () => { expect(shy({ x0: 750, y0: 290, x1: 1080, y1: 328 }, card, 460)).toEqual({ dx: 0, dy: 22 }); });
});
