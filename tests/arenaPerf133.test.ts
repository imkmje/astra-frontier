import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Lock } from '../src/arena/cadence';
import { meshNormals } from '../src/arena/hero/cloth';
import { heap } from '../src/arena/shapes';
import { casts, joinOf, opaqueOrder, REACH } from '../src/arena/trim';
import { Pacer } from '../src/render3d/pacer';
import { BIT, BrushWatch, PATCH, patchesOf, type Patch } from '../src/render3d/decalBake';

/** 자리만 셈하는 가짜 붓 */
const brush = (W = 1024, H = 768) => { let m = new DOMish(); const g = { canvas: { width: W, height: H }, lineWidth: 1, globalAlpha: 1, getTransform: () => m, setT: (a: number, d: number, e: number, f: number) => { m = new DOMish(a, d, e, f); } } as Record<string, unknown>; for (const n of ['beginPath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'quadraticCurveTo']) g[n] = () => {}; return g as unknown as CanvasRenderingContext2D & { setT(a: number, d: number, e: number, f: number): void }; };
class DOMish { b = 0; c = 0; constructor(public a = 1, public d = 1, public e = 0, public f = 0) {} }

describe('바닥 표시를 닿은 자리만 올린다', () => {
  it('붓이 화면 밖에만 닿으면 올릴 것이 없고, 안에 닿으면 그 자리를 모두 덮는다', () => {
    const g = brush(), w = new BrushWatch(g); g.setT(2, 2, 100, 50); g.beginPath(); g.arc(-500, 0, 20, 0, 7); g.fill(); expect(w.empty).toBe(true); expect(patchesOf(w, 1024, 768)).toEqual([]);
    g.beginPath(); g.arc(200, 100, 30, 0, 7); g.lineWidth = 4; g.stroke(); const b = w.box; expect(b.x0).toBeLessThanOrEqual(500 - 60 - 4); expect(b.x1).toBeGreaterThanOrEqual(500 + 60 + 4); expect(b.y0).toBeLessThanOrEqual(250 - 64); expect(b.y1).toBeGreaterThanOrEqual(250 + 64);
    const [p] = patchesOf(w, 1024, 768) as Patch[]; expect(p.size).toBe(256); expect(p.x).toBeLessThan(b.x0); expect(p.y).toBeLessThan(b.y0); expect(p.x + p.size).toBeGreaterThan(b.x1); expect(p.y + p.size).toBeGreaterThan(b.y1); expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x + p.size).toBeLessThanOrEqual(1024);
    w.reset(); expect(w.empty).toBe(true); g.globalAlpha = 0; g.fillRect(0, 0, 50, 50); expect(w.empty).toBe(true);
  });
  it('멀리 흩어진 표식은 작은 네모 여럿으로 나누고, 모든 붓질이 어느 네모엔가 통째로 든다', () => {
    const g = brush(), w = new BrushWatch(g), R = [[20, 700], [60, 640], [500, 30], [980, 720], [520, 50]]; for (const [x, y] of R) g.fillRect(x, y, 30, 30); const L = patchesOf(w, 1024, 768) as Patch[]; expect(L.length).toBe(3); expect(L.every((p) => p.size === BIT)).toBe(true); for (const [x, y] of R) expect(L.some((p) => p.x <= x && p.y <= y && p.x + p.size >= x + 30 && p.y + p.size >= y + 30)).toBe(true); for (const p of L) expect([p.x >= 0, p.y >= 0, p.x + p.size <= 1024, p.y + p.size <= 768]).toEqual([true, true, true, true]);
    w.reset(); g.fillRect(100, 100, 400, 300); expect(patchesOf(w, 1024, 768)).toMatchObject([{ size: PATCH }]); g.fillRect(0, 700, 20, 20); expect(patchesOf(w, 1024, 768)).toBe('all');
  });
  it('넓게 닿거나 닿은 곳을 모르는 붓질이면 통째로 올린다', () => {
    const g = brush(), w = new BrushWatch(g); g.fillRect(10, 10, 900, 20); expect(patchesOf(w, 1024, 768)).toBe('all'); w.reset(); g.fillText('가', 1, 1); expect(patchesOf(w, 1024, 768)).toBe('all');
    w.reset(); g.beginPath(); g.moveTo(5, 5); g.fill(new (class {})() as never); expect(patchesOf(w, 1024, 768)).toBe('all');
  });
});

describe('그리기 명령 덜기', () => {
  it('풀밭을 묶어도 포기가 하나도 빠지지 않고, 앞에서부터 솎으면 칸마다 고르게 남는다', () => {
    const geo = new THREE.PlaneGeometry(), mat = new THREE.MeshBasicMaterial(), m = new THREE.Matrix4(), list = [8, 4, 20].map((n, k) => { const o = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { o.setMatrixAt(i, m.makeTranslation(k * 100 + i, 0, 0)); o.setColorAt(i, new THREE.Color(k, i, 0)); } return o; }), xs = (o: THREE.InstancedMesh) => Array.from({ length: o.count }, (_, i) => o.instanceMatrix.array[i * 16 + 12]);
    const one = joinOf(list), all = xs(one); expect([...all].sort((a, b) => a - b)).toEqual(list.flatMap(xs).sort((a, b) => a - b)); all.forEach((x, i) => expect([one.instanceColor!.array[i * 3] * 100 + one.instanceColor!.array[i * 3 + 1]]).toEqual([x]));
    const half = all.slice(0, 16); [8, 4, 20].forEach((n, k) => expect(half.filter((x) => Math.floor(x / 100) === k).length).toBe(n / 2)); expect(one.boundingSphere!.radius).toBeGreaterThan(100);
  });
  it('차례 번호는 지키고, 그 안에서 셰이더와 재질끼리 모은다', () => {
    const mk = (renderOrder: number, prog: number, mat: number, z: number, id: number) => ({ groupOrder: 0, renderOrder, material: { id: mat, prog } as never, z, id }), f = opaqueOrder((m) => (m as unknown as { prog: number }).prog), l = [mk(1, 1, 1, 0, 1), mk(0, 2, 2, 5, 2), mk(0, 1, 9, 9, 3), mk(0, 2, 3, 1, 4), mk(0, 1, 4, 2, 5), mk(-1, 9, 9, 9, 6)].sort(f as never);
    expect(l.map((x) => x.id)).toEqual([6, 5, 3, 2, 4, 1]);
  });
  it('화면에 그림자가 닿을 수 있는 것은 하나도 빼지 않고, 닿지 않는 먼 것은 뺀다', () => {
    const cam = new THREE.PerspectiveCamera(35, 1.4, 1, 400); cam.position.set(0, 40, 40); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const eye = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), way = new THREE.Vector3(1, -0.5, 0.2).normalize(), s = new THREE.Sphere(new THREE.Vector3(), 2), p = new THREE.Vector3(); let cut = 0, n = 0;
    for (let x = -200; x <= 200; x += 8) for (let z = -120; z <= 120; z += 8) for (const y of [0, 6, 14]) { s.center.set(x, y, z); let seen = false; for (let t = 0; t < 120 && !seen; t += 0.5) { p.copy(s.center).addScaledVector(way, t); if (p.y < REACH.low) break; seen = eye.containsPoint(p); } const on = casts(eye, s, way); n++; if (seen) expect(on, `${x} ${y} ${z}`).toBe(true); if (!on) cut++; }
    expect(cut).toBeGreaterThan(n * 0.3); expect(casts(eye, s, new THREE.Vector3(1, 0, 0))).toBe(true); // 해가 지평선에 걸리면 거르지 않는다
  });
  it('조각을 합쳐도 점의 자리와 면의 방향이 그대로다', () => {
    const g = new THREE.Group(), a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial(); for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4), i < 3 ? a : b); o.position.set(i, 0.2, -i); o.rotation.set(i, i * 2, 0); o.scale.setScalar(1 + i * 0.2); o.castShadow = i !== 1; g.add(o); } g.position.set(3, 0, 1); g.updateMatrixWorld(true);
    const pts = (r: THREE.Object3D) => { const l: string[] = []; r.updateMatrixWorld(true); r.traverse((q) => { const m = q as THREE.Mesh, v = new THREE.Vector3(), n = new THREE.Vector3(); if (!m.isMesh) return; const N = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < m.geometry.attributes.position.count; i++) { v.fromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(m.geometry.attributes.normal as THREE.BufferAttribute, i).applyMatrix3(N).normalize(); l.push([...v.toArray(), ...n.toArray()].map((x) => (Math.round(x * 1000) / 1000 + 0).toFixed(3)).join()); } }); return l; };
    const was = pts(g), h = heap(g), now = pts(h); expect(h.children.length).toBe(3); expect(now.length).toBe(was.length); const near = (l: string[]) => l.map((x) => x.split(',').map(Number)).reduce((s, v) => s.map((q, i) => q + v[i] * (i + 1)), [0, 0, 0, 0, 0, 0]); near(now).forEach((x, i) => expect(x).toBeCloseTo(near(was)[i], 1));
  });
  it('빠른 면 방향 셈이 three 의 답과 같다', () => {
    const g = new THREE.TorusKnotGeometry(1, 0.3, 40, 7), P = g.attributes.position.array, B = new Float32Array(P.length); meshNormals(P, B, g.index!.array); g.computeVertexNormals(); const N = g.attributes.normal.array; for (let i = 0; i < B.length; i++) expect(B[i]).toBeCloseTo(N[i], 5);
  });
});

describe('저전력 모드로 1초 30번에 묶인 화면', () => {
  /** 규칙대로 돌려 보고, 화면이 흐려져 있던 시간(초)을 잰다 */
  const play = (gap: (i: number, scale: number) => number, sec: number, use = true) => { const p = new Pacer(), l = new Lock(); let t = 0, soft = 0, late = 0; for (let i = 0; t < sec; i++) { const ms = gap(i, p.scale); t += ms / 1000; p.tick(ms / 1000); if (use) p.hold = l.step(ms, p.stuck && p.scale > 0.6001); if (p.scale < 0.99) { soft += ms / 1000; if (t > sec / 2) late += ms / 1000; } } return { p, l, soft, late }; };
  it('한 번만 낮춰 보고, 다시는 흐려지지 않는다', () => {
    const locked = (i: number) => 1000 / 30 + (i % 3 - 1) * 0.4, was = play(locked, 400, false), now = play(locked, 400); expect(was.late).toBeGreaterThan(5); expect(now.late).toBe(0); expect(now.l.on).toBe(true); expect(now.soft).toBeLessThan(8);
  });
  it('묶인 것이 풀리면 다시 맡긴다', () => { const l = new Lock(); for (let i = 0; i < 200; i++) l.step(33.3, true); expect(l.on).toBe(true); for (let i = 0; i < 30; i++) l.step(16.7, false); expect(l.on).toBe(false); });
  it('선명도 때문에 느린 기기는 전처럼 낮춘다', () => { const r = play((_i, k) => 1000 / 60 * Math.max(1, 2 * k * k), 60); expect(r.l.on).toBe(false); expect(r.p.scale).toBeLessThan(0.85); });
  it('들쭉날쭉하게 느린 기기를 묶인 것으로 잘못 보지 않는다', () => { const l = new Lock(); for (let i = 0; i < 600; i++) l.step(26 + (i * 7) % 22, true); expect(l.on).toBe(false); });
});
