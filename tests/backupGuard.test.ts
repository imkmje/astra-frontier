/** 진행을 통째로 바꾸는 길은 모두 바꾸기 직전 상태를 되돌리기 지점에 남긴다 (6.0.3) */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('파일·백업 코드·되돌리기 지점으로 진행을 바꾸기 전에 지금 진행을 남긴다', () => {
  const lines = readFileSync(new URL('../src/ui/App.tsx', import.meta.url), 'utf8').split('\n');
  const at = lines.flatMap((l, i) => (l.includes('commit(reconcileSave(r.data, ctx))') ? [i] : []));
  expect(at.length).toBe(3);
  for (const i of at) expect(lines[i - 1]).toContain('pushRestorePoint(save');
});
