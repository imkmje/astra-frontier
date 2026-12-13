import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEFENSE_MODELS } from '../src/render3d/defenseModels';
import { DEFENSE_SETS } from '../src/data/defenses';
import { unitById } from '../src/data/registry';

describe('기원별 방어 시설 전용 모양', () => {
  it('강철 말고 모든 기원 방어 시설이 전용 모양을 가진다', () => {
    for (const [origin, ids] of Object.entries(DEFENSE_SETS)) {
      if (origin === '강철') continue;
      for (const id of ids ?? []) expect(DEFENSE_MODELS[id], id).toBeTypeOf('function');
    }
    for (const id of Object.keys(DEFENSE_MODELS)) expect(unitById.get(id)?.tags.includes('structure'), id).toBe(true);
  });
  it('동작 위상마다 땅에 선 건물을 짓는다 (바닥에서 시작, 키·폭이 기본 포탑 정도)', () => {
    for (const [id, build] of Object.entries(DEFENSE_MODELS)) for (const ph of [-1, 0, 0.5]) {
      const g = build(ph);
      let n = 0, kit = true;
      g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { n++; if (!(m.material as THREE.Material).userData.kit) kit = false; } });
      expect(n, id).toBeGreaterThan(8);
      expect(kit, id).toBe(true);
      const b = new THREE.Box3().setFromObject(g);
      expect(b.min.y, id).toBeGreaterThan(-0.3);
      expect(b.max.y, id).toBeGreaterThan(2.5);
      expect(b.max.y, id).toBeLessThan(7);
      expect(Math.max(b.max.x - b.min.x, b.max.z - b.min.z), id).toBeLessThan(7);
    }
  });
});
