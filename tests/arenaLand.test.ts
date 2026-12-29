import { beforeEach, describe, expect, it } from 'vitest';
import { inPolygon, solidOf } from '../src/engine/fieldWorks';
import { beamSpots, clearSpots, fit, groveSpots, isles, rimSpots, SHY_HILL } from '../src/arena/landspots';
import { ARENA_MISSION, BUSHES, MAPS, MAP_H, MAP_W, laneY, roadOf, enterMap } from '../src/arena/map';
import { BIOMES } from '../src/render3d/biomes';
import { outland, scarpAt, shyHill } from '../src/render3d/field/outland';
import { fieldRng } from '../src/render3d/field/shared';

describe('세 벌판의 풍경 자리', () => {
  beforeEach(() => enterMap('sylvan'));

  it('나무와 덤불은 바위섬 안이나 싸움터 바깥에만 선다 (막힌 자리와 보이는 자리가 같다)', () => {
    const solid = solidOf(ARENA_MISSION);
    for (const p of groveSpots(fieldRng(1), false)) {
      const out = p.x < 0 || p.y < 30 || p.x > MAP_W || p.y > MAP_H;
      expect(out || solid.some((s) => inPolygon(p, s)), `${p.x.toFixed()},${p.y.toFixed()}`).toBe(true);
    }
  });
  it('남쪽 둘레의 나무는 싸움터를 가릴 만큼 크지 않다', () => {
    for (const p of rimSpots(fieldRng(2), 200)) if (p.y > MAP_H) expect(fit(p, 2.3) * 5.6 * 14).toBeLessThanOrEqual(p.y - MAP_H + 1e-6);
  });
  it('풀숲 바로 앞의 섬에는 풀숲을 가리는 나무가 없다', () => {
    for (const p of groveSpots(fieldRng(5), false)) if (!p.bush && p.y < MAP_H) for (const b of BUSHES) {
      if (Math.abs(p.x - b.x) < b.rx && b.y < p.y && p.y - b.y < 200) expect(p.y - p.s * 5.6 * 14).toBeGreaterThanOrEqual(b.y - 1e-6);
    }
  });
  it('풀숲 앞의 나무는 언덕에 선 높이까지 더해도 풀숲의 아래쪽을 가리지 않는다', () => {
    for (const seed of [1, 5, 9]) for (const p of groveSpots(fieldRng(seed), false)) if (!p.bush && p.y < MAP_H) for (const b of BUSHES) {
      if (Math.abs(p.x - b.x) < b.rx && b.y < p.y && p.y - b.y < 200) expect(p.y - 14 * (SHY_HILL + p.s * 5.6)).toBeGreaterThanOrEqual(Math.min(p.y - 14 * SHY_HILL, b.y + b.ry * 0.4) - 1e-6);
    }
  });
  it('풀숲을 가리는 언덕만 낮추고, 풀숲을 적어 두지 않은 본편 지형은 그대로다', () => {
    const hill = [{ x: 0, y: 100 }, { x: 80, y: 100 }, { x: 80, y: 180 }, { x: 0, y: 180 }], at = (x: number, y: number) => ({ covers: [{ x, y, rx: 40, ry: 30 }] });
    expect(shyHill(at(40, 60), hill)).toBe(true); expect(shyHill(at(40, 200), hill)).toBe(false); expect(shyHill(at(300, 60), hill)).toBe(false); expect(shyHill({}, hill)).toBe(false);
    for (const m of Object.values(MAPS)) expect(m.mission.map.terrain.covers).toBe(m.bushes);
  });
  it('볕은 길 한가운데와 풀숲에 내리지 않고, 나비 자리는 모두 비어 있는 들이다', () => {
    const hid = (p: { x: number; y: number }) => BUSHES.some((b) => ((p.x - b.x) / b.rx) ** 2 + ((p.y - b.y) / b.ry) ** 2 < 1), sun = beamSpots(fieldRng(3)), moth = clearSpots(fieldRng(4), 30, 70);
    expect(sun.length).toBeGreaterThan(12); expect(moth).toHaveLength(30);
    for (const p of [...sun, ...moth]) { expect(Math.abs(p.y - laneY(roadOf(p), p.x))).toBeGreaterThan(60); expect(hid(p)).toBe(false); }
  });
  it('섬의 차례는 양쪽 진영이 거울처럼 같다', () => {
    for (const id of ['glacia', 'horizon'] as const) {
      enterMap(id); const all = isles().filter((e) => !e.gate);
      for (const e of all) expect(all.some((q) => q.i === e.i && Math.abs(q.x - (MAP_W - e.x)) < 2 && Math.abs(q.y - e.y) < 2)).toBe(true);
    }
  });
});

describe('바깥 땅의 모양과 빛깔', () => {
  it('싸움터 안과 붉은 협곡이 아닌 지형의 높이는 그대로 둔다', () => {
    expect(outland('dusk', 50, 40, 390, -3, 1.25)).toBe(1.25);
    expect(outland('grove', 50, -30, 390, 30, 7)).toBe(7);
    expect(outland(undefined, 50, -30, 390, 30, 7)).toBe(7);
  });
  it('절벽은 싸움터에서 떨어져 서고 두 단이 겹치지 않는다', () => {
    for (let x = -60; x < 450; x += 0.5) { expect(scarpAt(0, x)).toBeGreaterThan(5); expect(scarpAt(1, x) - scarpAt(0, x)).toBeGreaterThan(8); }
  });
  it('땅 빛깔은 외전의 세 지형에만 있다', () => {
    expect(Object.entries(BIOMES).filter(([, b]) => b.paint).map(([k]) => k).sort()).toEqual(['dusk', 'floe', 'grove']);
  });
});
