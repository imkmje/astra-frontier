import { grown } from './calmArena';
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { Cloth } from '../src/arena/hero/cloth';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { readRig } from '../src/arena/hero/rig';
import { setGlow } from '../src/arena/dusk';
import { DuskFx } from '../src/arena/duskfx';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 베스페르의 모형·동작·귀환·효과. 초상은 arenaHuntLook 이 오리지널을 모두 함께 본다 */
const id = HEROES.vesper.unitId, D = DESIGNS[id];
describe('베스페르의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.vesper.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); for (const k of ['vp_charge2', 'vp_sweep2', 'mech_vesper2']) expect(D.moves.casts[k], k).toBeTruthy(); expect(D.moves.death).toBeTruthy();
  });
  it('곧게 선다: 굽은 데가 없고 앞으로 기울지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.poise!).toBeGreaterThan(0.8); });
  it('노을이 차오르면 갑옷의 빛을 아래부터 켤 수 있게 층마다 다른 재질을 쓴다', () => { const src = readFileSync('src/arena/hero/vesper.ts', 'utf8'), l = /const SEAM = \[([^\]]*)\]/.exec(src)![1].split(', '); expect(l.length).toBe(6); expect(new Set(l).size).toBe(6); expect(src).toContain('userData.dusk'); });
  it('서 있을 때도, 걸을 때도, 어떤 기술을 쓸 때도 칼자루가 손에서 떨어지지 않는다', () => {
    const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), a = new Actor(R, tailor(R, id, 0.3), D.moves), at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 10 }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null as unknown, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } }, hand = a.doll.bones.find((o) => o.name === 'hand_r')!, p = new THREE.Vector3(), q = new THREE.Vector3();
    let t = 0, far = 0, near = 9; const step = (go: number) => { at.x += go; t += 1 / 60; a.update(u as never, at, t, t); a.doll.root.updateMatrixWorld(true); const blade = a.doll.root.userData.blade as THREE.Object3D; const d = p.setFromMatrixPosition(blade.matrixWorld).distanceTo(q.setFromMatrixPosition(hand.matrixWorld)) / a.doll.root.scale.x; far = Math.max(far, d); near = Math.min(near, d); };
    for (const go of [0, 0.1]) { for (let i = 0; i < 40; i++) step(go); for (const c of Object.keys(D.moves.casts)) { u.cast = { ability: c, slot: c, remaining: 0.3, total: 0.3 }; for (let i = 0; i < 18; i++) step(go); u.cast = null; for (let i = 0; i < 100; i++) step(go); } }
    expect(far).toBeLessThan(0.15); expect(far - near).toBeLessThan(0.01); a.dispose(); // 손목에서 손바닥까지의 길이 그대로
  }, 60000);
  it('뛰다가 갑자기 멈추거나 돌아서도 망토가 몸 앞으로 넘어오지 않는다', () => {
    const c = new Cloth(D.moves.cloth![0], new THREE.MeshStandardMaterial()), m = new THREE.Matrix4(), P = c.mesh.geometry.attributes.position, v = new THREE.Vector3(), top = D.moves.cloth![0].top, z0 = (top[0][2] + top[top.length - 1][2]) / 2; let x = 0, yaw = 0, front = -9;
    for (let i = 0; i < 260; i++) { const run = i % 130 < 60; if (run) x += 7 / 60; if (i > 130 && run) yaw += 5 / 60; m.makeRotationY(yaw).setPosition(Math.sin(yaw) * x, 0, Math.cos(yaw) * x); c.step(m, 1, 1 / 60, i / 60, [], new THREE.Vector3(0, 0, run ? -3 : 0)); const inv = m.clone().invert(); for (let j = 0; j < P.count; j++) front = Math.max(front, v.fromBufferAttribute(P, j).applyMatrix4(inv).z); }
    expect(front - z0).toBeLessThan(0.09); c.dispose(); // 주름의 두께와 어깨에 매단 줄의 굽이까지
  });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서, 노을이 비었을 때나 가득일 때나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const all of [false, true]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new DuskFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: 'vesper', seed: 9, map: 'glacia', teams: { player: ['vesper', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes[0], u = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, home = { ...u.pos }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); foe.stats.maxHp = foe.hp = 1e7; foe.cooldown = 1e9;
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.dusks) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 0, 2, 3, 0]) { h.cds.fill(0); setGlow(a, h, all ? 100 : 0); u.pos = { ...home }; foe.pos = { x: home.x + 150, y: home.y + 10 }; u.stats.maxHp = u.hp = 1e6; cast(a, h, i, { ...foe.pos }); run(i > 1 ? 150 : 66); }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.dusks.length).toBe(0); sane(); expect(rest(), `${all} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['charge', 'flash', 'sweep', 'wrap', 'burst', 'sunset']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
});
