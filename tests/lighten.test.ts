import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { InstanceCull } from '../src/render3d/field/cull';
import { LampPool } from '../src/render3d/lampPool';
import { PACE, Pacer } from '../src/render3d/pacer';

/** 초당 몇 장이 나오는지를 배율로 정해 놓고 sec 초 동안 돌린다 */
function run(p: Pacer, sec: number, fps: (scale: number) => number): { changes: number } {
  let changes = 0;
  for (let t = 0; t < sec;) { const dt = 1 / fps(p.scale); t += dt; if (p.tick(dt)) changes++; }
  return { changes };
}

describe('화면 선명도 자동 조절', () => {
  it('높음에서 30장이던 기기를 50장 위로 끌어올린다', () => {
    const p = new Pacer(), gpu = (s: number) => Math.min(60, 1000 / (4 + 29 * s * s)); // 배율 1 에서 약 30장
    run(p, 20, gpu);
    expect(gpu(p.scale)).toBeGreaterThanOrEqual(50);
    expect(p.scale).toBeGreaterThan(PACE.floor);
  });
  it('낮춰도 빨라지지 않으면(기기가 30장으로 묶은 때) 선명도를 되돌린다', () => {
    const p = new Pacer(); run(p, 12, () => 30);
    expect(p.scale).toBe(1);
  });
  it('넉넉하면 건드리지 않고, 여유가 생기면 되돌린다', () => {
    const p = new Pacer(); expect(run(p, 30, () => 60).changes).toBe(0);
    const q = new Pacer(0.7); run(q, 60, () => 60); expect(q.scale).toBe(1);
  });
  it('되돌렸다가 느려진 배율을 되풀이해 시도하지 않는다', () => {
    const p = new Pacer(), gpu = (s: number) => (s > 0.85 ? 44 : 60);
    expect(run(p, 80, gpu).changes).toBeLessThanOrEqual(5);
  });
});

describe('화면 밖 장식 빼기', () => {
  const cam = () => { const c = new THREE.PerspectiveCamera(30, 1.6, 1, 600); c.position.set(0, 60, 40); c.lookAt(0, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); return c; };
  it('보이는 것은 그대로 두고 먼 것만 뺀다. 돌아오면 모두 되살아난다', () => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 4), m = new THREE.Matrix4();
    [0, 5, 300, -400].forEach((x, i) => { im.setMatrixAt(i, m.makeTranslation(x, 0, 0)); im.setColorAt(i, new THREE.Color(i / 4, 0, 0)); });
    const cull = new InstanceCull(); cull.add(im);
    const c = cam(); expect(cull.update(c)).toBe(true); expect(im.count).toBe(2);
    expect(cull.update(c)).toBe(false);
    c.position.x += 300; c.updateMatrixWorld(); cull.update(c);
    expect(im.count).toBe(1); im.getMatrixAt(0, m); expect(m.elements[12]).toBe(300);
    const col = new THREE.Color(); im.getColorAt(0, col); expect(col.r).toBeCloseTo(0.5);
    c.position.x -= 300; c.updateMatrixWorld(); cull.update(c); expect(im.count).toBe(2);
  });
});

describe('작은 조명 모으기', () => {
  const lamp = (x: number) => { const l = new THREE.PointLight(0xff0000, 40, 20, 2); l.position.set(x, 3, 0); return l; };
  it('정해진 수만 켜고, 화면을 옮기면 가까운 것으로 서서히 바뀐다', () => {
    const p = new LampPool(2); [0, 10, 20, 200, 210].forEach((x) => p.add(lamp(x)));
    const L = p.group.children as THREE.PointLight[], at = new THREE.Vector3();
    for (let i = 0; i < 60; i++) p.update(at, 50, 1 / 60);
    expect(L.map((l) => l.position.x).sort((a, b) => a - b)).toEqual([0, 10]);
    expect(L.every((l) => l.intensity === 40)).toBe(true);
    at.x = 205; p.update(at, 50, 1 / 60); expect(L[0].intensity).toBeGreaterThan(30);
    for (let i = 0; i < 120; i++) p.update(at, 50, 1 / 60);
    expect(L.map((l) => l.position.x).sort((a, b) => a - b)).toEqual([200, 210]);
  });
  it('가까이에 조명이 없으면 모두 꺼진다', () => {
    const p = new LampPool(2); p.add(lamp(900)); p.update(new THREE.Vector3(), 50, 1);
    expect((p.group.children as THREE.PointLight[]).every((l) => l.intensity === 0)).toBe(true);
  });
});
