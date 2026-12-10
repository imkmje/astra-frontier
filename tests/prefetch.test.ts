/** 4.7: 미리 받기 주소가 모두 실제 파일을 가리키는지 (이름이 바뀌면 미리 받기가 헛돈다) */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { battleAssetUrls } from '../src/render3d/prefetch';

describe('전장 미리 받기 주소', () => {
  it('모든 작전의 자원 주소가 public/ 안의 실제 파일이다', () => {
    const missing: string[] = [];
    for (const m of missions) {
      for (const u of battleAssetUrls(m)) {
        const path = 'public/' + u.replace(/^.*?assets3d\//, 'assets3d/');
        if (!existsSync(path)) missing.push(`${m.id}: ${path}`);
      }
    }
    expect(missing).toEqual([]);
  });
  it('보행 기계는 압축한 .glb 를 쓴다', () => {
    expect(battleAssetUrls(missions[0]).filter((u) => u.includes('/mechs/')).every((u) => u.endsWith('.glb'))).toBe(true);
  });
});
