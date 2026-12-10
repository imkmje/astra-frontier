/* 3.38: 지도 지형 — 모든 임무의 지형이 정의돼 있고, 고유 재질 파일이 실제로 있다 */
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { missions } from '../src/data/registry';
import { BIOMES } from '../src/render3d/biomes';
import { DEFAULT_GROUND } from '../src/render3d/terrain3d';

const tex = (n: string, kind: string) => `public/assets3d/tex/${n}_${kind}.jpg`;

describe('지도 지형', () => {
  it('모든 임무의 지형이 BIOMES 에 있다', () => {
    for (const m of missions) expect(BIOMES[m.map.terrain.biome ?? 'dust'], m.id).toBeDefined();
  });
  it('고유 재질 지형은 색 4장 + 요철 2장 파일이 모두 있다', () => {
    for (const [id, b] of Object.entries(BIOMES)) {
      const names = b.tex ?? DEFAULT_GROUND;
      names.forEach((n) => expect(existsSync(tex(n, 'diff')), `${id}: ${n}`).toBe(true));
      names.slice(0, 2).forEach((n) => expect(existsSync(tex(n, 'nor')), `${id}: ${n} 요철`).toBe(true));
    }
  });
  it('임무 지도는 모두 고유 재질을 쓰고, 바닥 재질이 서로 겹치지 않는다 (3.39)', () => {
    const used = [...new Set(missions.map((m) => m.map.terrain.biome ?? 'dust'))];
    for (const b of used) expect(BIOMES[b].tex, b).toBeDefined();
    const grounds = used.map((b) => BIOMES[b].tex![0]);
    expect(new Set(grounds).size).toBe(used.length);
  });
  it('지형마다 지정한 하늘 빛 파일이 있다 (3.40)', () => {
    for (const [id, b] of Object.entries(BIOMES)) expect(existsSync(`public/assets3d/hdri/${b.hdri ?? 'dry_cracked_lake'}_1k.hdr`), id).toBe(true);
  });
  it('얼음·밀림·화산·결정 평원이 서로 다른 바닥 재질을 쓰고, 실제 임무에 배치돼 있다', () => {
    const four = ['ice', 'jungle', 'volcano', 'crystal'] as const;
    const grounds = four.map((k) => BIOMES[k].tex?.[0]);
    expect(new Set(grounds).size).toBe(4);
    expect(grounds).not.toContain(DEFAULT_GROUND[0]);
    const used = new Set(missions.map((m) => m.map.terrain.biome));
    for (const k of four) expect(used.has(k), k).toBe(true);
  });
});
