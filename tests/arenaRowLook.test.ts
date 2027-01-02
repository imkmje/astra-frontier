import { grown } from './calmArena';
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { readRig } from '../src/arena/hero/rig';
import { RowFx } from '../src/arena/rowfx';
import { addUnit, bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 도르의 모형·동작·귀환·효과. 초상은 arenaHuntLook 이 오리지널을 모두 함께 본다 */
const id = HEROES.dor.unitId, D = DESIGNS[id];
const field = (seed: number) => createArena({ hero: 'dor', seed, map: 'glacia', teams: { player: ['dor', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'vesper'] } } as never);
describe('도르의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.dor.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy();
  });
  it('곧게 선다: 굽은 데가 없고 앞으로 기울지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.poise!).toBeGreaterThan(0.8); });
  it('줄지어 나아가는 동안에는 두 손을 올리고, 끝나면 내린다', () => {
    const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), act = new Actor(R, tailor(R, id, 0.3), D.moves), at = { x: 0, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0, roll: 0, tall: 10 }, v = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } }, p = new THREE.Vector3(); let t = 0;
    const high = () => { for (let i = 0; i < 60; i++) { at.z += 0.1; t += 1 / 60; act.update(v as never, at, t, t, {}); } act.doll.root.updateMatrixWorld(true); return Math.min(...['hand_l', 'hand_r'].map((n) => act.doll.root.worldToLocal(p.setFromMatrixPosition(act.doll.bones.find((o) => o.name === n)!.matrixWorld)).y)); };
    const a = field(3), h = a.heroes[0], u = bodyOf(a, h)!, fx = new RowFx({ world: new THREE.Group(), unit: 0.1, heightAt: () => 0 } as never); a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 5; i++) stepArena(a);
    fx.seat(a, u, act.doll.root); expect(act.doll.root.userData.dorMarch).toBe(0); const low = high(); cast(a, h, 1, { x: u.pos.x + 200, y: u.pos.y }); for (let i = 0; i < 15; i++) stepArena(a); fx.seat(a, u, act.doll.root); expect(act.doll.root.userData.dorMarch).toBe(1); expect(high()).toBeGreaterThan(low + 0.15); act.doll.root.userData.dorMarch = 0; expect(high()).toBeLessThan(low + 0.05); act.dispose();
  }, 60000);
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서, 곁에 병사가 있을 때나 혼자일 때나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const men of [0, 4]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new RowFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = field(9); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes[0], u = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, home = { ...u.pos }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); foe.stats.maxHp = foe.hp = 1e7; foe.cooldown = 1e9;
      for (let i = 0; i < men; i++) addUnit(a, 'ug_shield', 'player', 'allyAI', { x: home.x - 20, y: home.y + (i % 2 ? 1 : -1) * (30 + 20 * i) }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: 1e6, atk: 0, cd: 9, range: 10, speed: 0, body: 8 });
      const sane = () => world.traverse((o) => { if ((o as THREE.Light).isLight) throw new Error('빛'); if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.rows) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 2, 3, 0]) { h.cds.fill(0); u.pos = { ...home }; foe.pos = { x: home.x + 100, y: home.y + 10 }; u.stats.maxHp = u.hp = 1e6; expect(cast(a, h, i, { ...foe.pos }), `${i}`).toBe(true); run(i === 3 ? 180 : 110); }
      for (let j = 0; j < 400; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.rows.length).toBe(0); sane(); expect(rest(), `${men} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['stomp', 'march', 'furrow', 'gate']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
});
