import { afterEach, describe, expect, it } from 'vitest';
import { CORE_POS, FOUNTAIN_R, HAVEN_POS, MAP, MAP_H, MAP_IDS, MAP_W, TOWER_POS, enterMap, laneY } from '../src/arena/map';
import { arcs, paveAt, paveGrid } from '../src/arena/paving';

afterEach(() => enterMap('horizon'));

describe('길과 광장의 포장', () => {
  it('어느 전장에서나 길 한가운데는 끊기지 않고 포장 안쪽이다', () => {
    for (const id of MAP_IDS) {
      enterMap(id); const arc = arcs();
      MAP.roads.forEach((_, r) => { for (let x = CORE_POS.player.x; x <= CORE_POS.enemy.x; x += 7) expect(paveAt(x / 10, laneY(r, x) / 10, arc).road, `${id} ${r} ${x}`).toBeGreaterThan(4); });
    }
  });
  it('갈림목에서 가장자리까지의 거리와 따라간 거리가 갑자기 튀지 않는다', () => {
    for (const id of MAP_IDS) {
      enterMap(id); const arc = arcs(), H = MAP_H / 10;
      for (let x = 55; x < 130; x += 0.5) for (let z = 20; z < H - 20; z += 1) {
        const a = paveAt(x, z, arc); if (a.road < 0.2) continue;
        const b = paveAt(x + 0.1, z, arc); expect(Math.abs(a.road - b.road), `${id} ${x},${z}`).toBeLessThan(0.6); expect(Math.abs(a.along - b.along), `${id} ${x},${z}`).toBeLessThan(1.5);
      }
    }
  });
  it('두 진영의 광장은 거울처럼 같고, 본진과 문앞 포탑을 품으며, 쉼터 원에 닿지 않는다', () => {
    for (const id of MAP_IDS) {
      enterMap(id); const arc = arcs(), W = MAP_W / 10, c = CORE_POS.player, t = TOWER_POS.player.find((v) => v.tier === 2)!, h = HAVEN_POS.player;
      for (const p of [c, t, { x: (c.x + t.x) / 2, y: c.y }]) { const k = paveAt(p.x / 10, p.y / 10, arc).plaza; expect(k).toBeGreaterThan(10); expect(paveAt(W - p.x / 10, p.y / 10, arc).plaza).toBeCloseTo(k, 6); }
      for (let i = 0; i < 48; i++) expect(paveAt((h.x + Math.cos(i / 48 * 2 * Math.PI) * FOUNTAIN_R) / 10, (h.y + Math.sin(i / 48 * 2 * Math.PI) * FOUNTAIN_R) / 10, arc).plaza, id).toBeLessThan(0);
    }
  });
  it('그물은 가볍다', () => { for (const id of MAP_IDS) { enterMap(id); const g = paveGrid(1.4, 1.2); expect(g.idx.length / 3, id).toBeLessThan(24000); expect(g.pave.length / 4).toBe(g.pos.length / 3); expect(g.pave.every(Number.isFinite)).toBe(true); } });
});
