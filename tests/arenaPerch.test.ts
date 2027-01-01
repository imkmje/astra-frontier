import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PERCH, Perches, perch } from '../src/arena/perch';
import { topBar, type Rect } from '../src/arena/shy';

const bar = (x: number, y: number): Rect => ({ x0: x - 60, x1: x + 59, y0: y - 4, y1: y + 16 });
const up = (r: Rect, dy: number): Rect => ({ ...r, y0: r.y0 + dy, y1: r.y1 + dy });
describe('영웅의 체력 띠는 늘 머리 바로 위에 있다', () => {
  it('옆으로 비키지 않는다: 그리는 자리의 가로는 언제나 발밑과 같다 (9는 왼쪽 레벨 칸을 더한 너비의 가운데를 맞춘 것)', () => {
    const s = readFileSync('src/arena/view.ts', 'utf8'); expect(s).toContain('fx = foot.x + 9, w = 92'); expect(s).not.toMatch(/tags\.get\(u\.uid\)\?*\.dx|o\?\.dx/);
  });
  it('겹치지 않으면 제자리, 겹치면 겹친 만큼만 위로 간다', () => {
    expect(perch(bar(300, 300), [], [bar(600, 300)])).toBe(0);
    const d = perch(bar(300, 300), [], [bar(330, 304)]); expect(d).toBeLessThan(0); expect(d).toBeGreaterThanOrEqual(-22); expect(up(bar(300, 300), d).y1).toBeLessThanOrEqual(bar(330, 304).y0);
  });
  it('여섯이 한자리에 뭉쳐도 머리에서 멀어지지 않는다', () => {
    const laid: Rect[] = []; for (let i = 0; i < 6; i++) { const r = bar(590 + i * 8, 380 + i * 5), d = perch(r, [], laid); expect(Math.abs(d)).toBeLessThanOrEqual(PERCH.lift); laid.push(up(r, d)); }
  });
  it('점수 칸 밑에 깔리면 몸 위로 조금 내려오고, 너무 멀면 내려오지 않는다', () => {
    const lid = topBar(1180); const d = perch(bar(590, 40), [lid], []); expect(d).toBeGreaterThan(0); expect(d).toBeLessThanOrEqual(PERCH.sink); expect(perch(bar(590, 40), [{ x0: 0, x1: 1180, y0: 0, y1: 300 }], [])).toBe(0);
  });
  it('한 장면에 훌쩍 뛰지 않고, 겹침의 경계에서 오르내리며 떨지 않는다', () => {
    const p = new Perches(); let was = 0, flips = 0, side = 0; for (let f = 0; f < 240; f++) {
      p.begin(1 + f / 60); const s = p.put(1, bar(300 + (f % 2 ? 1 : -1), 300), [], [bar(419, 300)]); if (f) { expect(Math.abs(s.dy - was)).toBeLessThan(8); if ((s.to < 0 ? 1 : 0) !== side) flips++; } was = s.dy; side = s.to < 0 ? 1 : 0; p.end();
    } expect(flips).toBeLessThanOrEqual(1);
  });
});
