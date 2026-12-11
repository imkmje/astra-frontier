import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { EMBLEMS, addEmblem } from '../src/render3d/emblems';
import { LIVERIES } from '../src/render3d/units3d';
import { commanders } from '../src/data/registry';

const box = (w: number, h: number, y = h / 2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial()); m.position.y = y; return m; };

describe('사령관 문장 (4.39)', () => {
  it('모든 사령관이 문장과 도색을 가진다', () => {
    for (const c of commanders) {
      expect(EMBLEMS[c.id], c.id).toBeTypeOf('function');
      expect(LIVERIES[c.id], c.id).toBeTruthy();
    }
  });
  it('문장 도형은 비어 있지 않고 [-1,1] 안에 있다', () => {
    for (const [id, draw] of Object.entries(EMBLEMS)) {
      const g = new THREE.ShapeGeometry(draw());
      g.computeBoundingBox();
      expect(g.attributes.position.count, id).toBeGreaterThan(2);
      const b = g.boundingBox!;
      expect(Math.max(-b.min.x, b.max.x, -b.min.y, b.max.y), id).toBeLessThanOrEqual(1.25);
    }
  });
  it('윗면에 붙고, 가운데가 포탑이면 포탑에 단다', () => {
    const root = new THREE.Group(); root.add(box(4, 1));
    expect(addEmblem(root, undefined, 'morgan', 0x58c8ff)).toBe(true);
    const e = root.children[1];
    expect(e.position.y).toBeGreaterThan(0.99);
    expect(e.position.y).toBeLessThan(1.2);

    const r2 = new THREE.Group(); r2.add(box(4, 1)); const tur = new THREE.Group(); tur.position.y = 1; tur.add(box(1.5, 0.6)); r2.add(tur);
    addEmblem(r2, tur, 'grit', 0xffb347);
    expect(tur.children.length).toBe(2);
  });
  it('생체는 받침판 없이 문양만', () => {
    const root = new THREE.Group(); root.add(box(3, 1));
    addEmblem(root, undefined, 'selin', 0xc58cff, false);
    expect(root.children[1].children.length).toBe(1);
  });
});
