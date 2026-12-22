import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';

describe('작전별 전장 사진 (5.67)', () => {
  it('모든 작전에 사진이 있다 (없으면 scripts/field-photos.mjs 로 찍는다)', () => {
    expect(missions.filter((m) => !existsSync(`public/fields/${m.id}.webp`)).map((m) => m.id)).toEqual([]);
  });
});
