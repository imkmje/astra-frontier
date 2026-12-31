import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIOMES } from '../src/render3d/biomes';
import { skyOf } from '../src/arena/relight';

describe('아레나: 그림 장치를 돌려받은 뒤의 빛', () => {
  it('다시 구울 하늘 그림이 모든 전장에 있고, 처음 지을 때 쓰는 것과 같다', () => {
    for (const b of Object.values(BIOMES)) expect(existsSync(`public/${skyOf(b.hdri).replace(/^\//, '')}`), b.hdri ?? '기본').toBe(true);
    expect(readFileSync('src/render3d/battle3d.ts', 'utf8')).toMatch(/hdri\/\$\{(b|this)\.bio\.hdri \?\? 'dry_cracked_lake'\}_1k\.hdr/);
  });
});
