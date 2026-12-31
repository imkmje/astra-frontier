import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { commanders } from '../src/data/roster';
import { HEROES } from '../src/arena/heroes';
import { loadoutKey, ORIGINALS } from '../src/arena/originals';

const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(d, f.name)) : /\.tsx?$/.test(f.name) ? [join(d, f.name)] : []));

describe('배포판에서도 그대로 도는가', () => {
  it('파일을 모으는 말에 묶을 때 통하지 않는 꼴을 쓰지 않는다', () => {
    const bad = files('src').filter((f) => readFileSync(f, 'utf8').split('\n').some((l) => /import\.meta\.glob[^;]*['"`][^'"`]*[!@+?*]\(/.test(l)));
    expect(bad).toEqual([]);
  });
  it('어느 영웅이든 원작 엔진이 아는 이름으로 시작한다', () => {
    const known = new Set(commanders.map((c) => c.id));
    for (const k of Object.keys(HEROES)) expect(known.has(loadoutKey(k)), k).toBe(true);
    for (const k of Object.keys(HEROES)) if (!known.has(k)) expect(ORIGINALS.has(k), k).toBe(true);
  });
});
