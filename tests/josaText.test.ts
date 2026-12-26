import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** 5.123: 게임 글에서 받침과 어긋난 조사(「트와일라잇」를, 보급 투하은)를 잡는다 */
const files = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  if (statSync(p).isDirectory()) return n === 'arena' ? [] : files(p);
  return /\.tsx?$/.test(n) && n !== 'changelog.ts' ? [p] : [];
});
const final = (c: string): 0 | 1 | 2 => {
  if (/\d/.test(c)) return '178'.includes(c) ? 2 : '036'.includes(c) ? 1 : 0;
  const j = (c.charCodeAt(0) - 0xac00) % 28;
  return j === 0 ? 0 : j === 8 ? 2 : 1;
};
const wrong = (c: string, j: string) => {
  const f = final(c);
  if (j === '으로') return f !== 1;
  if (j === '로') return f === 1;
  return f ? '는가를와'.includes(j) : '은이을과'.includes(j);
};

describe('받침과 조사', () => {
  it('묶음표와 숫자 뒤의 조사가 받침에 맞는다', () => {
    const bad: string[] = [];
    for (const f of files('src')) {
      for (const raw of readFileSync(f, 'utf8').split('\n')) {
        if (/^\s*(\/\/|\/?\*)/.test(raw)) continue;
        let l = raw.replace(/\/\/.*/, '');
        for (let i = 0; i < 3; i++) l = l.replace(/\([^()]*\)/g, '');
        for (const m of l.matchAll(/([가-힣]|\d)(?:[」』]|(?<=\d))(은|는|이|가|을|를|과|와|으로|로)(?=[ ,.」])/g))
          if (wrong(m[1], m[2])) bad.push(`${f}: ${m[0]}`);
        for (const m of l.matchAll(/([가-힣])를(?=[ ,.])/g)) if (final(m[1])) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
