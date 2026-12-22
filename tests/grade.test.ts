/** 5.74 지역별 색감: 지역마다 색이 다르되 화면 밝기가 크게 달라지지 않는다 */
import { describe, expect, it } from 'vitest';
import { BIOMES } from '../src/render3d/biomes';

const lum = (v: number[]) => v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
describe('지역별 색감', () => {
  const all = Object.entries(BIOMES);
  it('모든 지역의 색 보정이 저마다 다르다', () => {
    expect(new Set(all.map(([, b]) => JSON.stringify(b.grade))).size).toBe(all.length);
  });
  it('그늘과 밝은 곳의 밝기가 ±13% 안이고, 진하기·명암도 조금만 바뀐다', () => {
    for (const [id, { grade: g }] of all) {
      expect(Math.abs(lum(g.lo) - 1), `${id} 그늘`).toBeLessThan(0.13);
      expect(Math.abs(lum(g.hi) - 1), `${id} 밝은 곳`).toBeLessThan(0.13);
      expect(Math.abs(g.sat - 1), `${id} 진하기`).toBeLessThanOrEqual(0.12);
      expect(Math.abs(g.con - 1), `${id} 명암`).toBeLessThanOrEqual(0.06);
    }
  });
});
