import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { boneMarks, dimShadow, lighter, toolReady, weld } from '../src/arena/coarse';
import { CULL_PAD, InstanceCull } from '../src/render3d/field/cull';
import { carveRock, rockSkin } from '../src/render3d/field/rocks';
import { FIELD_LEAN } from '../src/render3d/field/shared';

const rock = () => carveRock(2, { cuts: 12, strata: 0.4, cracks: 0.5 }, 4, 'cliff'), call = (f: unknown) => (f as () => void)();
const fill = (n: number) => { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), n); im.castShadow = true; return im; };

describe('아레나: 그림자용 성근 세모', () => {
  it('겹친 점만 모으면 세모의 수와 자리가 그대로다', () => {
    const g = rock(), P = g.attributes.position, w = weld(P.array, null); expect(w.length).toBe(P.count); expect(new Set(w).size).toBeLessThan(P.count / 4);
    for (let i = 0; i < w.length; i++) for (let c = 0; c < 3; c++) expect(P.getComponent(w[i], c)).toBeCloseTo(P.getComponent(i, c), 3);
  });
  it('그림자를 그릴 때만 성근 세모를 가리키고, 끝나면 되돌린다. 앞서 걸린 일도 이어서 한다', async () => {
    await toolReady(); const m = new THREE.Mesh(rock(), new THREE.MeshStandardMaterial()), n = m.geometry.attributes.position.count; let was = 0; m.onBeforeShadow = () => { was++; };
    const dark = dimShadow(m, 0.015), R = m.geometry.drawRange; expect(dark).toBeGreaterThan(60); expect(dark).toBeLessThan(n / 3 * 0.7); expect([R.start, R.count]).toEqual([0, n]);
    call(m.onBeforeShadow); expect(was).toBe(1); expect([m.geometry.drawRange.start, m.geometry.drawRange.count]).toEqual([n, dark * 3]);
    call(m.onAfterShadow); expect([m.geometry.drawRange.start, m.geometry.drawRange.count]).toEqual([0, n]);
    for (let i = 0; i < n; i++) expect(m.geometry.index!.getX(i)).toBe(i); // 화면에 그리는 세모는 그대로
  });
  it('성근 바위도 겉크기가 거의 같다', async () => {
    await toolReady(); const m = new THREE.Mesh(rock(), new THREE.MeshStandardMaterial()), P = m.geometry.attributes.position, n = P.count; dimShadow(m, 0.015); const a = new THREE.Box3(), b = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) a.expandByPoint(v.fromBufferAttribute(P, i)); for (let i = n; i < m.geometry.index!.count; i++) b.expandByPoint(v.fromBufferAttribute(P, m.geometry.index!.getX(i)));
    expect(a.min.distanceTo(b.min)).toBeLessThan(0.06); expect(a.max.distanceTo(b.max)).toBeLessThan(0.06);
  });
  it('뼈가 다르면 표시도 멀고, 가벼운 모형은 쓰는 점만 담는다', async () => {
    const k = boneMarks(new THREE.BufferAttribute(Float32Array.from([3, 0, 4, 0, 3, 4]), 2), new THREE.BufferAttribute(Float32Array.from([1, 0, 1, 0, 0.5, 0.5]), 2)), at = (i: number) => new THREE.Vector3().fromBufferAttribute(k, i);
    expect(at(0).distanceTo(at(1))).toBeGreaterThan(0.1); expect(at(2).distanceTo(at(0).add(at(1)).multiplyScalar(0.5))).toBeLessThan(1e-6);
    await toolReady(); const g = new THREE.SphereGeometry(0.1, 40, 30), q = lighter(g, 0.0014); expect(q.index!.count).toBeLessThan(g.index!.count * 0.7); expect(Math.max(...q.index!.array)).toBe(q.attributes.position.count - 1); expect(Object.keys(q.attributes).sort()).toEqual(['normal', 'position', 'uv']);
  });
});

describe('전장 덜기 손잡이', () => {
  it('본편은 꺼져 있고, 켜면 화면 둘레의 바위를 그림자에만 낸다', () => {
    expect(FIELD_LEAN).toEqual({ split: false, rock: false });
    const cam = new THREE.PerspectiveCamera(30, 1.6, 1, 600); cam.position.set(0, 60, 40); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const gap = (x: number) => Math.min(...f.planes.map((p) => p.distanceToPoint(new THREE.Vector3(x, 0, 0)))); let edge = 0; while (gap(edge) > -CULL_PAD / 2) edge++;
    const build = () => { const im = fill(3); [edge, 0, 400].forEach((x, i) => im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0))); const c = new InstanceCull(); c.add(im); c.update(cam); return im; }, plain = build(); expect(plain.count).toBe(2);
    FIELD_LEAN.split = true; try { const im = build(), m = new THREE.Matrix4(); expect(im.count).toBe(1); im.getMatrixAt(0, m); expect(m.elements[12]).toBe(0); call(im.onBeforeShadow); expect(im.count).toBe(2); call(im.onAfterShadow); expect(im.count).toBe(1); } finally { FIELD_LEAN.split = false; }
  });
  it('바위 셰이더는 손잡이마다 따로 굽는다', () => {
    const key = () => rockSkin(new THREE.Texture(), [1, 1, 1], [1, 1, 1], 0.5).customProgramCacheKey(), a = key(); FIELD_LEAN.rock = true; try { expect(key()).not.toBe(a); } finally { FIELD_LEAN.rock = false; }
  });
});
