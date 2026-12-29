import { expect, it } from 'vitest';
import { commanders } from '../src/data/registry';

it('(5.195.1) 사령관이 다르면 병력 이름도 다르다', () => {
  const by = new Map<string, string[]>();
  for (const c of commanders) for (const u of c.units) by.set(u.name, [...(by.get(u.name) ?? []), c.name]);
  expect([...by].filter(([, who]) => who.length > 1)).toEqual([]);
});
