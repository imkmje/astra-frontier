import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TROOP_BASICS } from '../src/arena/basicfx';
import { Swarm } from '../src/arena/dreadfx';
import { Pups } from '../src/arena/hatchfx';
import { Nerve, pace } from '../src/arena/hero/nerve';
import { BLINK } from '../src/arena/hero/blink';
import { figureOf, readRig } from '../src/arena/hero/rig';
import { SOLDIERS } from '../src/arena/hero/soldiers';
import { AIM, bakeReel } from '../src/arena/hero/troops';
import { Worms } from '../src/arena/linksfx';
import { LARVA, gaitOf, pickMotion } from '../src/arena/motions';
import { createArena } from '../src/arena/sim';
import { addUnit, bodyOf, hurt } from '../src/arena/rules';
import type { UnitState } from '../src/engine/types';

type Fake = { uid: number; defId: string; side: string; recoil: number; swingAt?: number; hitFlash: number; targetUid: number | null; cooldown: number; vel: { x: number; y: number } };
const unit = (defId: string, uid = 7): Fake => ({ uid, defId, side: 'player', recoil: 0, hitFlash: 0, targetUid: null, cooldown: 0, vel: { x: 0, y: 0 } }), U = (u: Fake) => u as never as UnitState;
const at = (x = 0, yaw = 0) => ({ x, y: 0, z: 0, yaw, pitch: 0, roll: 0 });
type Herd = { hooks: Swarm['hooks']; enter(s: THREE.Scene): void; sweep(t: number): void; dispose(): void };
const bonesOf = (scene: THREE.Scene): THREE.Bone[] => { let b: THREE.Bone[] = []; scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) b = m.skeleton.bones; }); return b; };

/** 곧게 달리게 하고, 땅에 닿은 발끝이 디딘 동안 앞뒤로 밀린 몫(몸이 나아간 거리에 견준 값)을 낸다 */
function slip(herd: Herd, id: string, tips: Array<[number, [number, number, number]]>, v = 15): number {
  const scene = new THREE.Scene(), u = unit(id), p = new THREE.Vector3(), was = tips.map(() => new THREE.Vector3()), log: Array<Array<[number, number]>> = tips.map(() => []), dt = 1 / 60; herd.enter(scene);
  for (let k = 0; k < 240; k++) { herd.hooks.place!(U(u), at(k * dt * v), k * dt, k * dt); scene.updateMatrixWorld(true); if (k < 90) continue; const B = bonesOf(scene); tips.forEach(([b, q], i) => { p.set(...q).applyMatrix4(B[b].matrixWorld); if (k > 90) log[i].push([p.y, Math.abs(p.x - was[i].x)]); was[i].copy(p); }); }
  let sum = 0, n = 0; for (const L of log) { const y = L.map((q) => q[0]), lo = Math.min(...y), hi = Math.max(...y); for (const [h, d] of L) if (h < lo + (hi - lo) * 0.2) { sum += d; n++; } } herd.dispose(); return sum / n / (v * dt);
}

describe('부르는 병력의 몸 감각', () => {
  it('걸음은 나아간 거리로 흐르고, 디딘 발은 고르게 뒤로 밀린다', () => {
    for (let k = 0; k < 9; k++) expect(pace(0.05 * k)[0] - pace(0.05 * (k + 1))[0]).toBeCloseTo(0.05 / 0.55, 6);
    expect(pace(0.2)[1]).toBe(0); expect(pace(0.8)[1]).toBeGreaterThan(0.5); expect(pace(0.999)[0]).toBeCloseTo(0.5, 2);
    expect(slip(new Swarm(), 'sel_brood', [6, 8, 10, 12].map((b, i) => [b, [(i % 2 ? -1 : 1) * 0.22, -1.02, 0]]))).toBeLessThan(0.35); // 고치기 전 1.58
    expect(slip(new Pups(), 'arh_brood', [6, 8, 10, 12, 14, 16].map((b) => [b, [0, 0.21, 0]]))).toBeLessThan(0.25);
    expect(slip(new Worms(), 'odr_worm', [11, 13].map((b) => [b, [0, -0.24, 0.9]]))).toBeLessThan(0.35); // 고치기 전 0.89
  });
  it('움찔은 한 번에 한 번만, 번쩍임은 옅게, 돌아설 때는 부드럽게', () => {
    const u = unit('odr_worm'), n = new Nerve(U(u), at(), 0), o = { top: 5, quick: 14, late: false }; let peak = 0, shine = 0, starts = 0, was = 0;
    for (let k = 1; k <= 60; k++) { u.hitFlash = k % 6 < 4 ? 0.12 : 0; n.feel(U(u), at(), k / 60, o); if (was === 0 && n.sore > 0) starts++; was = n.sore; peak = Math.max(peak, n.sore); shine = Math.max(shine, n.flash); }
    expect(peak).toBeGreaterThan(0.95); expect(starts).toBeLessThanOrEqual(3); expect(shine).toBeLessThanOrEqual(BLINK.plain + 1e-6);
    n.feel(U(u), at(0, Math.PI), 61 / 60, o); expect(Math.abs(n.yaw)).toBeLessThan(1); for (let k = 62; k < 100; k++) n.feel(U(u), at(0, Math.PI), k / 60, o); expect(Math.abs(Math.abs(n.yaw) - Math.PI)).toBeLessThan(0.05);
  });
  it('무는 흐름은 규칙이 피해를 넣는 때(쏜 뒤 0.05초)에 끝까지 나가 있고, 치는 쪽을 번갈아 바꾼다', () => {
    const u = unit('sel_brood'), n = new Nerve(U(u), at(), 0), o = { top: 5, quick: 14, late: false }; u.targetUid = 3; u.cooldown = 0.15; n.feel(U(u), at(), 0.1, o); expect(n.bite(U(u), 0.1)).toBeCloseTo(0.2, 2);
    u.recoil = 1; u.cooldown = 0.55; n.feel(U(u), at(), 0.2, o); const h = n.hand; expect(n.bite(U(u), 0.25)).toBeGreaterThan(0.41); expect(n.bite(U(u), 0.25)).toBeLessThan(0.55); u.recoil = 0; n.feel(U(u), at(), 0.5, o); u.recoil = 1; n.feel(U(u), at(), 0.8, o); expect(n.hand).toBe(-h);
    expect(TROOP_BASICS.sel_brood.near).toBe(true); // 총구 불꽃 대신 물린 자국
  });
  it('유충은 땅에서 솟고, 물 때는 0.05초 뒤에 무는 자세까지 가 있다', () => {
    const u = unit(LARVA.id, 9001), f = 1 / 60; let t = 5, p = pickMotion(U(u), t)!; expect(p.sway!.up).toBeLessThan(-1.5); let up = p.sway!.up;
    while (t < 5.38) { t += f; p = pickMotion(U(u), t)!; expect(p.sway!.up).toBeGreaterThanOrEqual(up); up = p.sway!.up; } while (t < 6) { t += f; } expect(pickMotion(U(u), t)).toBeNull();
    u.targetUid = 3; u.cooldown = 0.3; let fwd = 0, back = 0; while (u.cooldown > 1e-6) { t += f; u.cooldown = Math.max(0, u.cooldown - f); const q = pickMotion(U(u), t); if (q) { expect(Math.abs(q.sway!.fwd - fwd)).toBeLessThan(0.5); fwd = q.sway!.fwd; back = Math.min(back, fwd); } } expect(back).toBeLessThan(-0.25);
    u.recoil = 1; u.cooldown = 0.55; for (let k = 0; k < 4; k++) { p = pickMotion(U(u), t)!; t += f; } expect(p.b).toBe(102); expect(p.f).toBeGreaterThan(0.9); expect(p.sway!.fwd).toBeGreaterThan(0.6);
    for (let k = 0; k < 40; k++) { t += f; u.recoil = Math.max(0, u.recoil - 0.07); u.cooldown = 1; pickMotion(U(u), t); } expect(pickMotion(U(u), t)).toBeNull(); expect(typeof gaitOf).toBe('function');
  });
  it('부른 벌레와 망령은 쓰러질 때 하얗게 터지지 않고, 병사와 난수는 그대로다', () => {
    const run = (kind: 'larva' | 'melee') => { const a = createArena({ hero: 'lennox', seed: 9 }), me = bodyOf(a, a.heroes[0])!, u = addUnit(a, 'sel_brood', 'enemy', 'enemyAI', { x: me.pos.x + 60, y: me.pos.y }, { kind, hero: kind === 'larva' ? 3 : null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, grown: 1 } as never, { hp: 50, atk: 5, cd: 1, range: 90, speed: 0, body: 8 }); a.b.particles.length = 0; hurt(a, u, 1e6, { hero: 0, uid: me.uid } as never); return a.b.particles; };
    expect(run('larva').some((p) => p.kind === 'flash' && p.color === '#ffffff')).toBe(false); expect(run('melee').some((p) => p.kind === 'flash')).toBe(true);
  });
});

describe('병사의 걸음과 겨눔', () => {
  const raw = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  it('달릴 때 디딘 발이 땅에 붙어 있다', () => {
    for (const id of ['lgn_bulwarkGuard', 'ug_shield', 'v07_shockRifleman', 'ug_guard']) {
      const D = SOLDIERS[id], fig = figureOf(R, D.frame), Q = bakeReel(R, id), d = Q.tex.image.data as unknown as Float32Array, W = Q.bones * 12, N = Q.run.n, step = D.moves.stride / N;
      const P = ['ball_l', 'ball_r'].map((b) => { const p = fig.at(b), o = fig.id(b) * 12; return Array.from({ length: N }, (_, i) => [1, 2].map((r) => { const q = (Q.run.from + i) * W + o + r * 4; return d[q] * p.x + d[q + 1] * p.y + d[q + 2] * p.z + d[q + 3]; })); });
      let n = 0, sum = 0; for (let i = 1; i < N; i++) { const f = P[0][i][0] < P[1][i][0] ? P[0] : P[1]; if (f[i][0] < 0.05 && f[i - 1][0] < 0.05) { sum += Math.abs(f[i][1] - f[i - 1][1] + step); n++; } }
      expect(n, id).toBeGreaterThan(3); expect(sum / n / step, id).toBeLessThan(0.12); Q.tex.dispose();
    }
  });
  it('총을 든 병사만 겨눈 채 기다리고, 그 장면은 총이 앞을 본다', () => {
    for (const id of ['v07_shockRifleman', 'ug_guard']) { const D = SOLDIERS[id], fig = figureOf(R, D.frame), Q = bakeReel(R, id), d = Q.tex.image.data as unknown as Float32Array; expect(Q.hits[0]).toBeLessThan(AIM.quick); for (const s of [AIM.at - AIM.sway, AIM.at, AIM.at + AIM.sway]) { const o = (Q.atks[0].from + Math.round(s * 30)) * Q.bones * 12 + fig.id(D.muzzle!.bone) * 12; expect(Math.abs(d[o + 6]), id).toBeLessThan(0.15); expect(d[o + 10], id).toBeGreaterThan(0.95); } Q.tex.dispose(); }
    for (const id of ['icl_siegeWalker', 'ug_lancer']) expect(SOLDIERS[id].moves.attacks[0].hit!).toBeGreaterThan(AIM.quick);
  });
});
