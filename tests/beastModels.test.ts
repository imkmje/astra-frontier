/** 5.65 외계 생물로 다시 지은 병력: 자세가 바뀌어도 꼭짓점 수가 같고, 땅을 딛고, 공격 자세가 서 있는 자세와 다르다 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COMMANDER_MODELS } from '../src/render3d/units3d';
import { BEAST_UNITS, IDLE_UNITS, KNIGHT_STRIDE } from '../src/render3d/knightModel';
import { unitById } from '../src/data/registry';

const shape = (g: THREE.Group) => { const v: number[] = []; g.traverse((o) => { if (o instanceof THREE.Mesh) v.push(o.geometry.attributes.position.count); }); return v.join(','); };
const box = (g: THREE.Group) => { g.updateMatrixWorld(true); return new THREE.Box3().setFromObject(g); };

describe('외계 생물 병력', () => {
  for (const id of BEAST_UNITS) it(id, () => {
    expect(unitById.get(id), id).toBeDefined();
    const f = COMMANDER_MODELS[id]; expect(f, id).toBeDefined();
    const still = f(-1), want = shape(still), b0 = box(still);
    expect(b0.min.y).toBeGreaterThan(-0.12); expect(b0.min.y).toBeLessThan(0.12);
    for (const ph of [0, 0.25, 0.5, 0.75, 3, 3.1667, 3.3333, 3.5, 3.6667, 3.8333, 5, 5.25, 5.75]) {
      const g = f(ph); expect(shape(g), `${id} ${ph}`).toBe(want);
      expect(box(g).min.y, `${id} ${ph}`).toBeGreaterThan(-0.2);
    }
    expect(box(f(3.3333)).max.x).not.toBeCloseTo(b0.max.x, 2);
    // 서 있을 때 숨 쉰다: 들숨과 날숨의 키가 다르고, 숨쉬기 자세가 전장에서 쓰이도록 등록돼 있다
    expect(Math.abs(box(f(5.25)).max.y - box(f(5.75)).max.y)).toBeGreaterThan(0.005); expect(IDLE_UNITS.has(id)).toBe(true);
    expect(KNIGHT_STRIDE[id], id).toBeGreaterThan(0);
  });
});
