/** 작전 지도 이름표: 지도 밖으로 잘리지 않고 서로 겹치지 않는다 (6.0.2) */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { hasTag, placeTags } from '../src/ui/mapTags';

describe('작전 지도 이름표', () => {
  for (const m of missions) {
    it(`${m.name}: 이름표가 지도 안에 있고 서로 겹치지 않는다`, () => {
      const { width: W, height: H, points } = m.map;
      const n = new Set(m.objectives.flatMap((o) => ('pointId' in o && o.pointId ? [o.pointId] : [])));
      const tags = placeTags(points, n, W, H);
      expect(tags.length).toBe(points.filter(hasTag).length);
      for (const t of tags) {
        expect(t.x, t.text).toBeGreaterThanOrEqual(0); expect(t.x + t.w, t.text).toBeLessThanOrEqual(W);
        expect(t.y, t.text).toBeGreaterThanOrEqual(0); expect(t.y + t.h, t.text).toBeLessThanOrEqual(H);
      }
      const hit = tags.flatMap((a, i) => tags.slice(i + 1).filter((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).map((b) => `${a.text}/${b.text}`));
      expect(hit).toEqual([]);
    });
  }
});
