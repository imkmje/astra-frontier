/* 3.36.3: 부관 고르기는 기원별로 묶이고, 전속 부관은 맨 뒤 */
import { describe, it, expect } from 'vitest';
import { deputyOptions } from '../src/data/registry';
import { groupDeputiesByOrigin, ORIGINS } from '../src/data/origins';

describe('부관 기원별 정렬 (3.36.3)', () => {
  const groups = groupDeputiesByOrigin(deputyOptions);
  it('모든 부관이 한 번씩 들어간다', () => {
    expect(groups.flatMap((g) => g.items).map((d) => d.id).sort()).toEqual(deputyOptions.map((d) => d.id).sort());
  });
  it('기원 차례대로 묶이고 전속 부관은 맨 뒤', () => {
    const order = Object.keys(ORIGINS);
    const keys = groups.map((g) => g.key);
    const known = keys.filter((k) => k !== 'dedicated');
    expect(known).toEqual([...known].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    if (keys.includes('dedicated')) expect(keys[keys.length - 1]).toBe('dedicated');
    expect(groups.every((g) => g.items.every((d) => (d.origin ?? 'dedicated') === g.key))).toBe(true);
  });
});
