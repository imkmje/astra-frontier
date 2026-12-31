/** 결과 화면이 알려 주는 「새로 열린 것」 (6.0.4) */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { commanders } from '../src/data/registry';
import { gainedBetween, rowsOf } from '../src/ui/levelRows';

it('여러 레벨을 한 번에 올라도 그 사이에 열린 것을 모두, 한 번씩만 알려 준다', () => {
  for (const c of commanders) {
    const all = c.levels.filter((l) => l.level > 1).flatMap((l) => rowsOf(c, l));
    expect(gainedBetween(c, 1, 99).length, c.name).toBe(all.length);
    const split = [...gainedBetween(c, 1, 5), ...gainedBetween(c, 5, 99)];
    expect(split.map((r) => r.name).sort(), c.name).toEqual(all.map((r) => r.name).sort());
    expect(gainedBetween(c, 4, 4)).toEqual([]);
    for (const d of c.doctrines ?? []) if (d.unlockLevel > 1) expect(gainedBetween(c, d.unlockLevel - 1, d.unlockLevel).some((r) => r.kind === '교리' && r.name === d.name), `${c.name} ${d.name}`).toBe(true);
  }
});

it('일일 목표와 원정 소식을 도전 과제라고 부르지 않는다', () => {
  const app = readFileSync(new URL('../src/ui/App.tsx', import.meta.url), 'utf8');
  expect(app).toContain("tag: '일일 목표'");
  expect(readFileSync(new URL('../src/ui/ResultModal.tsx', import.meta.url), 'utf8')).not.toContain('도전 과제 <b>');
});
