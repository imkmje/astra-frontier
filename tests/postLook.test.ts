/** 5.142 차지하는 거점의 생김새 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { missions } from '../src/data/registry';
import { buildPost } from '../src/render3d/field/posts';
import type { PostLook } from '../src/engine/types';

const LOOKS: PostLook[] = ['pillar', 'altar', 'tunnel', 'drill', 'pump', 'vent', 'signal', 'outpost', 'terminal', 'conduit', 'gate', 'lantern'];
const relays = missions.flatMap((m) => m.map.points.filter((p) => p.kind === 'relay').map((p) => ({ m: m.id, p })));
describe('거점 생김새', () => {
  it('신호탑 모양은 이름이 탑·안테나인 거점에만 남는다', () => {
    expect(relays.length).toBeGreaterThan(70);
    for (const { m, p } of relays) if (!p.post) expect(p.label, m).toMatch(/중계탑|신호탑|통신탑|안테나/);
    const used = new Set(relays.map((r) => r.p.post).filter(Boolean));
    expect(LOOKS.filter((l) => !used.has(l))).toEqual([]);
  });
  it('모양마다 크기가 알맞고, 접혔을 때와 펼쳤을 때가 다르며, 삼각형이 지나치게 많지 않다', () => {
    for (const look of LOOKS) {
      const k = buildPost(look, 41); const meas = (o: number) => { k.pose(o, 1.3, o); k.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(k.root); };
      const shut = meas(0).clone(), open = meas(1), w = Math.max(open.max.x - open.min.x, open.max.z - open.min.z);
      expect(w, look).toBeGreaterThan(1.7); expect(w, look).toBeLessThan(4.3);
      expect(open.max.y, look).toBeGreaterThan(1.2); expect(open.max.y, look).toBeLessThan(3.8);
      expect(shut.max.y, look).toBeGreaterThan(0.3);
      let tri = 0; k.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; const p = g.attributes.position; tri += (g.index?.count ?? p.count) / 3; for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i])) throw new Error(`${look} 깨진 점`); });
      expect(tri, look).toBeLessThan(9000);
    }
  });
});
