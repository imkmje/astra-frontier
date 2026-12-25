import * as THREE from 'three';
import { expect, it } from 'vitest';
import { snapSun } from '../src/render3d/sunGrid';

it('카메라가 움직여도 그림자 지도의 칸은 땅 위에서 미끄러지지 않는다', () => {
  const cell = 260 / 2048, dir = new THREE.Vector3(-130, 62, 40), cam = new THREE.OrthographicCamera(-130, 130, 130, -130, 10, 530), p = new THREE.Vector3(12.3, 4, -7.7);
  const cellOf = (x: number, z: number, snap: boolean) => { const at = new THREE.Vector3(x, 0, z); if (snap) snapSun(at, dir, cell); cam.position.copy(at).add(dir); cam.lookAt(at); cam.updateMatrixWorld(); const q = p.clone().project(cam); return [q.x, q.y].map((v) => { const c = v * 1024; return c - Math.floor(c); }); };
  const base = cellOf(0, 0, true), gap = (a: number[]) => Math.max(...a.map((v, i) => { const d = Math.abs(v - base[i]); return Math.min(d, 1 - d); })); let loose = 0;
  for (let i = 1; i < 40; i++) { expect(gap(cellOf(i * 0.217, i * 0.083, true))).toBeLessThan(1e-3); loose = Math.max(loose, gap(cellOf(i * 0.217, i * 0.083, false))); } expect(loose).toBeGreaterThan(0.2);
  expect(snapSun(new THREE.Vector3(50.05, 0, 20.02), dir, cell).distanceTo(new THREE.Vector3(50.05, 0, 20.02))).toBeLessThan(cell);
});
