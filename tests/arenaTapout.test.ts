import { describe, expect, it } from 'vitest';
import { TAP, isTap } from '../src/arena/tapout';

describe('창 밖을 톡 눌러 닫기', () => {
  const from = { x: 200, y: 500, t: 1000 };
  it('제자리에서 짧게 눌렀다 떼면 톡이다', () => { expect(isTap(from, { x: 204, y: 503, t: 1100 })).toBe(true); });
  it('끌면(걷기) 톡이 아니다', () => { expect(isTap(from, { x: 200 + TAP.still + 1, y: 500, t: 1100 })).toBe(false); });
  it('오래 누르고 있으면 톡이 아니다', () => { expect(isTap(from, { x: 200, y: 500, t: 1000 + TAP.ms + 1 })).toBe(false); });
});
