import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { commanders } from '../src/data/roster';

/** 5.186 사령관 화면과 위키가 쓰는 병력 그림 (public/units). 빠지면 scripts/unit-photos.mjs 로 찍는다 */
describe('병력 그림', () => {
  const ids = commanders.flatMap((c) => c.units.filter((u) => u.side === 'player').map((u) => u.id));
  it('모든 사령관의 병력에 그림이 있다', () => {
    expect(ids.filter((id) => !existsSync(`public/units/${id}.webp`))).toEqual([]);
  });
  it('쓰지 않는 그림이 남아 있지 않다', () => {
    const want = new Set(ids);
    expect(readdirSync('public/units').filter((f) => !want.has(f.replace('.webp', '')))).toEqual([]);
  });
});
