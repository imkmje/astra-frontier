import { grown } from './calmArena';
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { readRig } from '../src/arena/hero/rig';
import { studyAll, witness } from '../src/arena/annal';
import { AnnalFx } from '../src/arena/annalfx';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 칼릭스의 모형·동작·귀환·효과. 초상은 arenaHuntLook 이 오리지널을 모두 함께 본다 */
const id = HEROES.calix.unitId, D = DESIGNS[id];
describe('칼릭스의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.calix.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy();
  });
  it('곧게 선다: 굽은 데가 없고 앞으로 기울지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.poise!).toBeGreaterThan(0.8); });
  it('칠 때는 비석의 자루가 손에 쥐이고, 서거나 걸을 때는 등에 지어 얼굴을 가리지 않는다', () => {
    const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), a = new Actor(R, tailor(R, id, 0.3), D.moves), at = { x: 0, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0, roll: 0, tall: 10 }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } }, bone = (n: string) => a.doll.bones.find((o) => o.name === n)!, p = new THREE.Vector3(), q = new THREE.Vector3(); let t = 0;
    const step = (go: number, c: string | null, s0: number) => { at.z += go; t += 1 / 60; a.update(u as never, at, t, t, c ? { cast: { id: c, at: s0 } } : {}); a.doll.root.updateMatrixWorld(true); }, held = () => a.doll.root.userData.grip as THREE.Object3D, k = () => a.doll.root.scale.x;
    for (const go of [0, 0.14]) for (let i = 0; i < 90; i++) { step(go, null, 0); if (i > 30) expect(a.doll.root.worldToLocal(p.setFromMatrixPosition(held().matrixWorld)).z).toBeLessThan(-0.15); }
    for (const c of ['cx_rubbing', 'ult']) { const s0 = t; for (let i = 0; i < 30; i++) step(0, c, s0); expect(p.setFromMatrixPosition(held().matrixWorld).distanceTo(q.setFromMatrixPosition(bone('hand_r').matrixWorld)) / k(), c).toBeLessThan(0.19); for (let i = 0; i < 150; i++) step(0, null, 0); } a.dispose();
  }, 60000);
  it('다 익힌 적이 많을수록 비석의 글이 밝아진다', () => {
    const a = createArena({ hero: 'calix', seed: 3, map: 'glacia', teams: { player: ['calix', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'vesper'] } } as never), h = a.heroes[0], fx = new AnnalFx({ world: new THREE.Group(), unit: 0.1, heightAt: () => 0 } as never), o = new THREE.Object3D(); fx.seat(a, bodyOf(a, h)!, o); expect(o.userData.annal).toBe(0); studyAll(a, h, true); fx.seat(a, bodyOf(a, h)!, o); expect(o.userData.annal).toBe(3);
  });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서, 적을 익혔을 때나 모를 때나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const all of [false, true]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new AnnalFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: 'calix', seed: 9, map: 'glacia', teams: { player: ['calix', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes[0], u = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, home = { ...u.pos }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); foe.stats.maxHp = foe.hp = 1e7; foe.cooldown = 1e9;
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.annals) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 0, 2, 3, 0]) { h.cds.fill(0); studyAll(a, h, all); u.pos = { ...home }; foe.pos = { x: home.x + 150, y: home.y + 10 }; u.stats.maxHp = u.hp = 1e6; cast(a, h, i, { ...foe.pos }); run(i === 3 ? 200 : i > 1 ? 150 : 66); if (i === 1 && all) { const o = a.heroes[3]; witness(a, o, 0); run(60); } }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.annals.length).toBe(0); sane(); expect(rest(), `${all} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['slab', 'memo', 'band', 'shelf', 'tome', 'ray']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
});
