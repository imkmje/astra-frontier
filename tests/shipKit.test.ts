import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { SHIP_IDS, SHIP_UNITS } from '../src/render3d/shipKit';
import { classify } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';

describe('공개 우주선 모델 (4.33)', () => {
  it('연결된 병종은 모두 실제로 있고 하늘을 나는 기계다', () => {
    for (const id of Object.keys(SHIP_UNITS)) {
      const def = unitById.get(id)!;
      expect(def, id).toBeTruthy();
      expect(['air', 'drone']).toContain(classify(def).kind);
    }
  });
  it('기체 파일이 모두 있다', () => {
    for (const id of SHIP_IDS) expect(existsSync(`public/assets3d/ships/${id}.glb`), id).toBe(true);
  });
});
