import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { nest } from '../src/arena/hero/arche';
import { Plant } from '../src/arena/hero/garden';
import { scrapGiant } from '../src/arena/hero/grit';
import { Husk } from '../src/arena/hero/husk';
import { CARRIER, STRAFE, flightAt, type Flight } from '../src/arena/links';
import { BOMB_FALL, NOSE, bombAt, planePose } from '../src/arena/linksfx';
import { trainSway } from '../src/arena/motions';
import type { UnitState } from '../src/engine/types';

const flight = (kind: Flight['kind']): Flight => ({ id: 1, hero: 0, side: 'player', kind, at: 10, from: { x: 0, y: 0 }, dir: 0, len: 700, w: 120, n: 0, until: 14, hit: [] } as never);
/** 그려지는 조각들의 한가운데 (안 보이는 것은 뺀다) */
const spots = (root: THREE.Object3D): THREE.Vector3[] => { root.updateMatrixWorld(true); const l: THREE.Vector3[] = [], m = new THREE.Matrix4(); root.traverse((o) => { const q = o as THREE.InstancedMesh; if (!q.isMesh || !q.visible) return; const sk = q as unknown as THREE.SkinnedMesh; if (sk.isSkinnedMesh) { const A = q.geometry.attributes, sum = sk.skeleton.bones.map(() => new THREE.Vector4()), v = new THREE.Vector3(); for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position as THREE.BufferAttribute, i); sum[A.skinIndex.getX(i)].add(new THREE.Vector4(v.x, v.y, v.z, 1)); } sum.forEach((s, i) => l.push(v.set(s.x, s.y, s.z).divideScalar(s.w).clone().applyMatrix4(sk.skeleton.bones[i].matrixWorld))); return; } if (!q.geometry.boundingSphere) q.geometry.computeBoundingSphere(); const c = q.geometry.boundingSphere!.center; if (q.isInstancedMesh) for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, m); l.push(c.clone().applyMatrix4(m).applyMatrix4(q.matrixWorld)); } else l.push(c.clone().applyMatrix4(q.matrixWorld)); }); return l; };

describe('전투기와 모함', () => {
  it('모함의 폭탄은 규칙이 터뜨리는 바로 그때 그 자리에 떨어진다', () => {
    const f = flight('carrier'); for (let n = 0; n < CARRIER.n; n++) {
      const hit = f.at + CARRIER.first + n * CARRIER.every, last = bombAt(f, n, hit - 1e-6)!, first = bombAt(f, n, hit - BOMB_FALL + 1e-6)!;
      expect(last.u).toBeCloseTo(1, 4); expect(last.k).toBeCloseTo((n + 0.5) / CARRIER.n, 4); expect(first.k).toBeCloseTo(flightAt(f, hit - BOMB_FALL), 4); expect(bombAt(f, n, hit + 0.001)).toBeNull(); expect(bombAt(f, n, hit - BOMB_FALL - 0.01)).toBeNull();
    }
  });
  it('전투기는 쏘는 동안 낮게 날고, 기수 앞의 땅을 쏘며, 다 쏘면 치솟는다', () => {
    expect(planePose(0.5).h).toBeLessThan(planePose(0).h); expect(planePose(1.6).h).toBeGreaterThan(planePose(1).h + 3); expect(planePose(1.4).pitch).toBeGreaterThan(0.1); expect(planePose(-0.4).pitch).toBeLessThan(-0.1); expect(NOSE).toBeGreaterThan(30); expect(STRAFE.sweep).toBeGreaterThan(0);
    for (let k = -0.6; k < 1.8; k += 0.02) expect(Math.abs(planePose(k + 0.02).h - planePose(k).h)).toBeLessThan(0.6);
  });
});

describe('고철 거인', () => {
  const g = scrapGiant(), pose = (strike: number, collapse: number, blows: number, side = 1, beat = 0.9) => { g.update(3, 1, 0, strike, collapse, 0, { blows, side, beat }); return spots(g.root); };
  const top = (blows: number): number => { g.update(3, 1, 0, 0.3, 0, 0, { blows }); g.root.updateMatrixWorld(true); const r = [0, 0], v = new THREE.Vector3(); g.root.traverse((o) => { const q = o as THREE.Mesh, p = q.isMesh ? q.geometry.attributes.position : null; (q as THREE.SkinnedMesh).skeleton?.update(); if (p) for (let i = 0; i < p.count; i += 3) { q.getVertexPosition(i, v).applyMatrix4(q.matrixWorld); if (Math.abs(v.x) > 0.6) r[+(v.x > 0)] = Math.max(r[+(v.x > 0)], v.y); } }); return r[1] - r[0]; }; // 왼쪽(+x)이 오른쪽보다 높은 만큼
  it('오른손, 왼손, 두 손을 차례로 쳐든다', () => {
    expect(top(1)).toBeLessThan(-1); expect(top(2)).toBeGreaterThan(1); expect(Math.abs(top(3))).toBeLessThan(0.2); expect(top(4)).toBeLessThan(-1);
  });
  it('주저앉거나 앞이나 뒤로 넘어가고, 조각은 땅 위에 남는다', () => {
    const z = (l: THREE.Vector3[]) => l.reduce((s, p) => s + p.z, 0) / l.length, sit = z(pose(0, 0.42, 0, -1)), fore = z(pose(0, 0.42, 0, 1, 0.9)), back = z(pose(0, 0.42, 0, 1, 0.1));
    expect(fore - sit).toBeGreaterThan(0.5); expect(sit - back).toBeGreaterThan(0.5);
    for (const [s, b] of [[-1, 0], [1, 0.9], [1, 0.1]]) for (const c of [0.5, 0.75, 1]) for (const p of pose(0, c, 0, s, b)) expect(p.y).toBeGreaterThan(-0.25);
  });
  it('쓰러지는 동안 조각이 한 화면에 튀지 않는다', () => { for (const [s, b] of [[-1, 0], [1, 0.9], [1, 0.1]]) { let was = pose(0, 0.01, 0, s, b); for (let c = 0.01 + 1 / 102; c < 0.95; c += 1 / 102) { const now = pose(0, c, 0, s, b); now.forEach((p, i) => expect(p.distanceTo(was[i]), `${s} ${b} ${c}`).toBeLessThan(0.6)); was = now; } } });
});

describe('서 있는 것들의 반응', () => {
  it('식물은 맞으면 휘청이고, 흙은 땅에 남는다', () => {
    for (const stage of [0, 1, 2] as const) { const p = new Plant(true, 3); p.set(stage, 0, true); p.update(2); p.hit(2, 0.4); let tilt = 0, soil = 0; const look = () => p.root.traverse((o) => { const r = Math.hypot(o.rotation.x, o.rotation.z); if (o.name === 'soil') soil = Math.max(soil, r); else if (o.parent?.name === ['sprout', 'bush', 'tree'][stage]) tilt = Math.max(tilt, r); }); for (let t = 2; t < 2.5; t += 1 / 60) { p.update(t); look(); } expect(tilt).toBeGreaterThan(0.08); p.fall(3); for (let t = 3; t < 3.6; t += 1 / 60) { p.update(t); look(); } expect(tilt).toBeGreaterThan(1.1); expect(soil).toBe(0); p.update(4); expect(p.gone).toBe(true); p.dispose(); }
  });
  it('허물은 맞으면 밀렸다가 제자리로 돌아온다', () => {
    const h = new Husk(true, 2), body = h.root.children[0]; h.rise(0, true); h.update(1); h.hit(1, 0.3); let far = 0; for (let t = 1; t < 1.6; t += 1 / 60) { h.update(t); far = Math.max(far, Math.hypot(body.rotation.x, body.rotation.z)); } expect(far).toBeGreaterThan(0.07); h.update(3); expect(Math.hypot(body.rotation.x, body.rotation.z)).toBeLessThan(0.03); h.dispose();
  });
  it('둥지는 맞으면 꽃잎을 오므리고, 열차는 앞을 들고 나가 달리는 내내 튄다', () => {
    const n = nest(), wide = () => n.root.children[0].scale.x; n.update(1, 1); const w = wide(); n.update(1, 1, 0, 0, false, { sore: 1 }); expect(wide()).toBeLessThan(w - 0.08); n.dispose();
    const u = { uid: 77, defId: 'lc_runaway', pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, hp: 10, stats: { maxHp: 10 } } as never as UnitState, R: number[] = []; let was = 0; for (let t = 5; t < 6; t += 1 / 60) { const q = trainSway(u, t)!; if (t < 5.2) R.push(q.pitch); expect(Math.abs(q.up - was)).toBeLessThan(0.3); was = q.up; expect(q.up).toBeGreaterThanOrEqual(0); } expect(Math.min(...R)).toBeLessThan(-0.08);
  });
});
