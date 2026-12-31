import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { UnitState } from '../src/engine/types';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS } from '../src/arena/hero/index';
import { reshape } from '../src/arena/hero/physique';
import { figureOf, glide, newStance, readRig } from '../src/arena/hero/rig';
import { HEROES } from '../src/arena/heroes';

const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), HZ = 60;
const blank = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, 0.1, 1, 0, 0, 1.1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); g.setIndex([0, 1, 2]); return g; };
/** 그물 없이 뼈만 있는 영웅을 실제 빠르기로 움직인다. 길이는 모두 m (키 1.83 기준) */
const stage = (id: string) => {
  const D = DESIGNS[id], H = Object.values(HEROES).find((h) => h.unitId === id)!, B = reshape(R, D.frame, D.shape!, figureOf(R, D.frame), blank(), D.moves), a = new Actor(R, { ...B, habit: D.habit, stand: D.stand, mats: () => [new THREE.MeshBasicMaterial()], tris: 1 }, D.moves), v = H.speed * 0.1 / (D.tall / B.top);
  const at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: B.top }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } } as unknown as UnitState, bone = (n: string) => a.doll.bones.find((o) => o.name === n)!; let t = 0;
  return { a, v, at, M: D.moves, bone, /** dir: 보는 쪽에 대한 가는 쪽(라디안) */ go(k: number, dir = 0) { t += 1 / HZ; at.x += Math.cos(dir) * v * k / HZ; at.z += Math.sin(dir) * v * k / HZ; a.update(u, at, t, t); a.doll.root.updateMatrixWorld(true); }, p: (n: string) => new THREE.Vector3().setFromMatrixPosition(bone(n).matrixWorld) };
};
/** 디딘 발이 땅에서 미끄러지는 빠르기의 가운데 값 (몸 빠르기에 대한 비율). 앞으로 걸을 때는 낮게 스치며 나아가는 발을 뺀다 */
const slip = (id: string, dir: number): number => {
  const s = stage(id), log: Record<string, THREE.Vector3[]> = { ball_l: [], ball_r: [] }, out: number[] = [], way = new THREE.Vector3(Math.cos(dir), 0, Math.sin(dir)); for (let i = 0; i < 220; i++) { s.go(1, dir); if (i >= 90) for (const n in log) log[n].push(s.p(n)); }
  for (const L of Object.values(log)) { const low = Math.min(...L.map((q) => q.y)); for (let i = 1; i < L.length; i++) { const d = L[i].clone().sub(L[i - 1]).setY(0).multiplyScalar(HZ / s.v); if (L[i].y < low + 0.025 && (dir !== 0 || d.dot(way) < 1)) out.push(d.length()); } } s.a.dispose(); out.sort((x, y) => x - y); return out[out.length >> 1];
};
/** 발로 땅을 딛는 영웅. 떠다니는 영웅과, 일부러 땅을 스치듯 미끄러지는 카론(rise 0.1)은 뺀다 */
const WALKERS = Object.keys(DESIGNS).filter((id) => { const M = DESIGNS[id].moves; return !M.hover && M.run !== 'idle' && M.run !== 'shieldIdle' && (M.rise ?? 0) < 0.08; });

describe('아레나: 걸음이 땅을 딛는다', () => {
  it('앞으로 걸을 때 디딘 발이 미끄러지지 않는다', () => { expect(WALKERS.length).toBeGreaterThan(50); for (const id of WALKERS) expect(slip(id, 0), id).toBeLessThan(0.2); }, 120000);
  it('적을 보며 물러나거나 비껴 걸을 때 발이 가는 쪽으로 디딘다', () => { for (const id of WALKERS.filter((_, i) => i % 3 === 0)) { expect(slip(id, Math.PI), `${id} 뒤`).toBeLessThan(0.25); expect(slip(id, 1.2), `${id} 옆`).toBeLessThan(0.55); } }, 120000);
  it('걸음을 떼고 멈출 때 팔다리가 한 장면에 껑충 뛰지 않는다', () => {
    for (const id of WALKERS) { const s = stage(id), N = ['Head', 'hand_l', 'hand_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r']; let w: THREE.Vector3[][] = [], worst = 0, who = ''; const step = (k: number, see = true) => { s.go(k); const P = N.map((n) => s.p(n).sub(new THREE.Vector3(s.at.x, 0, 0))); if (see && w.length > 1) P.forEach((p, i) => { const d = p.addScaledVector(w[1][i], -2).add(w[0][i]).length(); if (d > worst) { worst = d; who = N[i]; } }); w = [...w.slice(-1), N.map((n) => s.p(n).sub(new THREE.Vector3(s.at.x, 0, 0)))]; };
      for (let i = 0; i < 90; i++) step(0, false); for (let i = 0; i < 30; i++) step(1); for (let i = 0; i < 40; i++) step(0); s.a.dispose(); expect(worst, `${id} ${who}`).toBeLessThan(0.16); }
  }, 120000);
  it('자세를 넘기는 동안 목표가 반 바퀴를 넘어 돌아도 도는 쪽이 뒤집히지 않는다', () => {
    const from = newStance(R), way = new Float32Array(from.q.length), was = new THREE.Quaternion(), now = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0); for (let i = 3; i < from.q.length; i += 4) from.q[i] = 1; let worst = 0;
    for (let i = 0; i <= 20; i++) { const to = newStance(R); to.q.set(from.q); now.setFromAxisAngle(X, (2.2 + i * 0.1)).normalize(); if (now.w < 0) now.set(-now.x, -now.y, -now.z, -now.w); now.toArray(to.q as unknown as number[], 0); glide(from, to, i / 20, way, i === 0); now.fromArray(to.q as unknown as number[], 0); if (i) worst = Math.max(worst, now.angleTo(was)); was.copy(now); } expect(worst).toBeLessThan(0.35);
  });
});
