import { describe, expect, it } from 'vitest';
import { deck, inView, shy, type Rect } from '../src/arena/shy';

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

describe('화면 가장자리와 단추', () => {
  const r = (x: number, y = 200, half = 100) => ({ x0: x - half, x1: x + half, y0: y - 40, y1: y });
  it('글이 화면 끝에서 잘리면 안으로 당긴다', () => {
    expect(inView(r(600), 1180, 820)).toEqual({ dx: 0, dy: 0 }); expect(inView(r(1170), 1180, 820).dx).toBe(-98); expect(inView(r(20), 1180, 820).dx).toBe(88);
  });
  it('스킬 단추 밑에 살짝 걸리면 위로 올린다', () => { const o = inView(r(1100, 560), 1180, 820); expect(560 + o.dy).toBeLessThan(520); expect(inView(r(1100, 700), 1180, 820).dy).toBe(0); });
  it('단추 묶음과 상태 판이 놓이는 자리는 화면 안쪽 아래에 있고 서로 겹치지 않는다', () => {
    for (const [W, H] of [[1024, 768], [1180, 820], [1376, 1032]]) { const [pad, me] = deck(W, H); expect(hits(pad, me)).toBe(false); expect(me.x0).toBeGreaterThan(0); expect(pad.x1).toBe(W); expect(pad.y1).toBe(H); }
  });
});
