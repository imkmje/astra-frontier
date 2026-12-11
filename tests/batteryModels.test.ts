import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BATTERY_MODELS } from '../src/render3d/batteryModels';
import { COMMANDER_MODELS } from '../src/render3d/commanderModels';
import { unitById } from '../src/data/registry';

describe('기원 후열 포대 전용 모양 (4.38)', () => {
  it('네 포대 모두 실제 병종이고, 사령관 전용 모양 목록에 들어 있다', () => {
    for (const id of Object.keys(BATTERY_MODELS)) {
      expect(unitById.get(id), id).toBeTruthy();
      expect(COMMANDER_MODELS[id]).toBe(BATTERY_MODELS[id]);
    }
  });
  it('동작 위상마다 부품이 있는 모양을 짓는다', () => {
    for (const [id, build] of Object.entries(BATTERY_MODELS)) for (const ph of [-1, 0, 0.5]) {
      const g = build(ph);
      let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; });
      expect(n, id).toBeGreaterThan(8);
    }
  });
});
