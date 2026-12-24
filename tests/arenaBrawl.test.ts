import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CRUSH, crush, crushReset, crushStep, ease, keepOf, Keeper, offscreen, shareOf } from '../src/arena/brawl';
import { Citadel } from '../src/arena/citadel';
import { Crowd } from '../src/arena/elementsfx';
import { meshNormals } from '../src/arena/hero/cloth';
import { FX } from '../src/mockup/fx';

const lights = (o: THREE.Object3D): number => { let n = 0; o.traverseVisible((x) => { if ((x as THREE.Light).isLight) n++; }); return n; };
const sizes = (c: Crowd): number[] => { const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); return Array.from({ length: c.mesh.count }, (_, i) => { c.mesh.getMatrixAt(i, m); m.decompose(p, q, s); return s.x; }); };

describe('아레나: 난전 덜기', () => {
  it('둘이 싸우는 만큼은 그대로 두고, 많이 겹치면 줄이되 정한 몫은 남긴다', () => {
    expect(keepOf(0.3)).toBe(1); expect(keepOf(CRUSH.free)).toBe(1); expect(keepOf(2)).toBeCloseTo(CRUSH.free / 2); expect(keepOf(50)).toBe(CRUSH.least);
    const of = (k: number) => Array.from({ length: 200 }, (_, i) => shareOf(i, k)); expect(of(1).every((x) => x === 1)).toBe(true);
    const half = of(0.5).reduce((a, x) => a + x, 0) / 200; expect(half).toBeGreaterThan(0.4); expect(half).toBeLessThan(0.62);
  });
  it('몫은 한 장면에 확 바뀌지 않고, 싸움이 끝나면 돌아온다', () => {
    crushReset(); let was = 1; for (let i = 0; i < 60; i++) { crush.area = 5000; const k = crushStep(1000, 1 / 60); expect(was - k).toBeLessThanOrEqual(CRUSH.fall / 60 + 1e-9); was = k; } expect(was).toBeCloseTo(CRUSH.least);
    for (let i = 0; i < 90; i++) was = crushStep(1000, 1 / 60); expect(was).toBe(1);
  });
  it('조각이 많아도 작은 것은 남고 큰 것만 접힌다', () => {
    const c = new Crowd(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 80, 1);
    const fill = (s: number) => { c.begin(); for (let i = 0; i < 80; i++) c.put(i, 0, 0, s, s); c.end(); return sizes(c); };
    crushReset(); expect(fill(6).every((x) => Math.abs(x - 6) < 1e-4)).toBe(true);
    crush.keep = 0.5; expect(fill(0.8).every((x) => Math.abs(x - 0.8) < 1e-4)).toBe(true); const big = fill(6); expect(big.filter((x) => x < 0.1).length).toBeGreaterThan(20); expect(big.filter((x) => x > 5.9).length).toBeGreaterThan(20); crushReset(); c.dispose();
  });
  it('화면 밖 포탑과 본진을 감추어도 켜진 등의 수는 그대로다 (바뀌면 모든 셰이더를 새로 만든다)', () => {
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());
    for (const kind of ['base', 'tower'] as const) { const c = new Citadel('player', kind), n = lights(c.root); let seen = 0; const count = () => { seen = 0; c.root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) seen++; }); return seen; }; const all = count(); expect(all).toBeGreaterThan(5); c.away(true); expect(lights(c.root)).toBe(n); expect(count()).toBe(0); c.away(false); expect(count()).toBe(all); c.dispose(); }
  });
  it('감춘 사이에 옮긴 것도 다시 보일 때 제자리에 선다', () => {
    const s = new THREE.Scene(), g = new THREE.Group(), o = new THREE.Object3D(); o.position.x = 1; g.add(o); s.add(g); ease(s); s.updateMatrixWorld(); g.visible = false; g.position.x = 5; s.updateMatrixWorld(); expect(o.matrixWorld.elements[12]).toBe(1); g.visible = true; s.updateMatrixWorld(); expect(o.matrixWorld.elements[12]).toBe(6);
  });
  it('화면 밖을 넉넉한 여백을 두고 가린다', () => {
    const c = new THREE.PerspectiveCamera(50, 1.4, 1, 1000); c.position.set(0, 100, 100); c.lookAt(0, 0, 0); c.updateMatrixWorld(); const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    expect(offscreen(f, 0, 0, 0, 10)).toBe(false); expect(offscreen(f, 100, 0, 0, 60)).toBe(false); expect(offscreen(f, 400, 0, 0, 60)).toBe(true);
  });
  it('셰이더를 하나씩만 마무리하고 끝까지 붙든다', () => {
    const mk = () => ({ usedTimes: 1, done: 0, isReady: () => true, getUniforms() { this.done++; } }), a = [mk(), mk()], k = new Keeper(); k.step(a); expect(a.map((x) => x.done)).toEqual([1, 0]); expect(a.map((x) => x.usedTimes)).toEqual([2, 2]); a.push(mk()); k.step(a); k.step(a); k.step(a); expect(a.map((x) => x.done)).toEqual([1, 1, 1]); expect(a[2].usedTimes).toBe(2); expect(k.late).toBe(1); expect(k.left).toBe(0);
  });
  it('에코 옷자락의 면 방향은 three 가 내는 것과 같다', () => {
    const g = new THREE.TorusKnotGeometry(1, 0.3, 40, 8); g.computeVertexNormals(); const B = new Float32Array(g.attributes.normal.array.length); meshNormals(g.attributes.position.array, B, g.index!.array); let far = 0; for (let i = 0; i < B.length; i++) far = Math.max(far, Math.abs(B[i] - g.attributes.normal.array[i])); expect(far).toBeLessThan(1e-3);
  });
  it('본편의 연기는 그대로다: 줄이라는 말이 없으면 크기가 같고, 산 조각만 올려 보낸다', () => {
    const fx = new FX(() => 0), p = { x: 0, y: 0, z: 0, life: 1, s0: 4, s1: 8 }; for (let i = 0; i < 40; i++) fx.smoke.add({ ...p }); fx.update(0.25); const g = fx.smoke.points.geometry, S = g.attributes.psize as THREE.BufferAttribute; expect(S.array[0]).toBeCloseTo(6); expect(S.array[39]).toBeCloseTo(6); expect(g.drawRange.count).toBe(40); expect(S.updateRanges).toEqual([{ start: 0, count: 40 }]);
    fx.smoke.share = 0.5; fx.update(0.001); const left = Array.from(S.array.slice(0, 40)); expect(left.filter((x) => x < 0.1).length).toBeGreaterThan(8); expect(left.filter((x) => x > 5.9).length).toBeGreaterThan(8);
  });
});
