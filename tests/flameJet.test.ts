/** 5.150 불을 뿜는 병력의 불길 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { unitById } from '../src/data/registry';
import { FlameJets, breathesFire, holdOf } from '../src/render3d/flameJet';
import type { FX } from '../src/mockup/fx';

const cam = new THREE.PerspectiveCamera(40, 1.5, 0.1, 500); cam.position.set(0, 40, 30); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
function burn(n: number, seconds: number) {
  const made: Array<{ x: number; vx: number; vz: number; drag: number; life: number }> = [];
  const fx = { glow: { add: (p: never) => made.push(p) }, smoke: { add: () => {} } } as unknown as FX, jets = new FlameJets(fx);
  for (let i = 0; i < n; i++) jets.fire(i, new THREE.Vector3(0, 2, i), new THREE.Vector3(10, 1, i), 9, 0);
  for (let t = 0; t < seconds; t += 1 / 60) jets.update(1 / 60, cam);
  return made;
}

describe('불길', () => {
  it('불을 뿜는 병력은 넷이고, 쏘는 간격보다 불길이 길다', () => {
    const list = [...unitById.values()].filter(breathesFire);
    expect(list.map((d) => d.id).sort()).toEqual(['ev_flamer', 'ign_flamer', 'ign_giant', 'mrg_flameTank']);
    const tank = list.find((d) => d.id === 'mrg_flameTank')!;
    expect(holdOf(tank)).toBeGreaterThan(tank.stats.attackCooldown);
  });
  it('불꽃이 노린 곳 언저리까지 간다', () => {
    const p = burn(1, 1).filter((q) => q.life > 0.3); expect(p.length).toBeGreaterThan(50);
    for (const q of p) { const far = q.x + (q.vx * (1 - Math.exp(-q.drag * q.life))) / q.drag; expect(far).toBeGreaterThan(6); expect(far).toBeLessThan(13); }
  });
  it('여럿이 뿜으면 하나하나의 조각이 줄고, 그치면 더 나오지 않는다', () => {
    expect(burn(15, 1).length).toBeLessThan(burn(1, 1).length * 7);
    const made: unknown[] = [], fx = { glow: { add: (p: unknown) => made.push(p) }, smoke: { add: () => {} } } as unknown as FX, j = new FlameJets(fx);
    j.fire(1, new THREE.Vector3(), new THREE.Vector3(5, 0, 0), 0.1, 0); for (let i = 0; i < 30; i++) j.update(1 / 60, cam);
    const n = made.length; j.update(1 / 60, cam); expect(made.length).toBe(n); expect(j.has(1)).toBe(false);
  });
});
