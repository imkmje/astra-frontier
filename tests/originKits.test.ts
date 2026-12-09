import { describe, it, expect } from 'vitest';
import { commanders } from '../src/data/registry';
import { kitFor, ORIGIN_KITS } from '../src/render3d/originKits';

describe('기원별 유닛 외형', () => {
  it('네 기원 모두 장식 묶음이 있다', () => {
    expect(Object.keys(ORIGIN_KITS).sort()).toEqual(['echo', 'phase', 'scrap', 'stellar']);
  });
  it('기원이 있는 사령관은 장식 묶음을 받는다', () => {
    for (const c of commanders) if (['위상', '항성', '잔향', '고철'].includes(c.origin ?? '')) expect(kitFor(c.id), c.id).toBeDefined();
  });
  it('모르는 사령관이면 장식 없음', () => {
    expect(kitFor('nobody')).toBeUndefined();
    expect(kitFor(undefined)).toBeUndefined();
  });
});
