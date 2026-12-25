/** 5.113 부대 문장: 모든 사령관의 문장이 실제로 만들어져야 한다. (카야 문장이 만들어지지 않아 외바퀴·압송 수레가 전장에 나오지 않았다) */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { commanders } from '../src/data/registry';
import { addEmblem } from '../src/render3d/emblems';

describe('부대 문장', () => {
  for (const c of commanders) {
    it(`${c.name}: 문장이 만들어지고 좌표가 멀쩡하다`, () => {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1.4)));
      expect(() => addEmblem(root, undefined, c.id, 0xffffff)).not.toThrow();
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const p = o.geometry.getAttribute('position');
        expect(p.count).toBeGreaterThan(0);
        for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i]!)) throw new Error('좌표가 숫자가 아니다');
      });
    });
  }
});
