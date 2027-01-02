import { grown } from './calmArena';
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import type { FrontMood } from '../src/arena/hero/mos';
import { readRig } from '../src/arena/hero/rig';
import { AHEAD, STAND } from '../src/arena/front';
import { MosFx } from '../src/arena/mosfx';
import { castBlock } from '../src/arena/castwhy';
import { bodyOf, cast, hurt } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 모스의 모형·동작·귀환·효과. 초상은 arenaHuntLook 이 오리지널을 모두 함께 본다 */
const id = HEROES.mos.unitId, D = DESIGNS[id];
const body = () => {
  const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), a = new Actor(R, tailor(R, id, 0.3), D.moves), at = { x: 0, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0, roll: 0, tall: 10 }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } }; let t = 0;
  const step = (n: number, o: object | ((q: number) => object) = {}, go = 0) => { for (let i = 0; i < n; i++) { at.z += go; t += 1 / 60; a.update(u as never, at, t, t, typeof o === 'function' ? o(i / 60) : o); } a.doll.root.updateMatrixWorld(true); }, pos = (n: string) => a.doll.root.worldToLocal(new THREE.Vector3().setFromMatrixPosition(a.doll.bones.find((o) => o.name === n)!.matrixWorld)), door = () => a.doll.root.userData.leaf as THREE.Object3D;
  return { a, step, pos, door, now: () => t, grip: () => door().localToWorld(new THREE.Vector3(0.02, 0.76, -0.15)), local: (v: THREE.Vector3) => a.doll.root.worldToLocal(v) };
};
describe('모스의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.mos.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy(); expect(D.moves.attacks.length).toBeGreaterThan(1);
  });
  it('곧게 선다: 굽은 데가 없고 앞으로 기울지 않는다', () => {
    expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.poise!).toBeGreaterThan(0.8);
    const b = body(); b.step(90); expect(Math.abs(b.pos('Head').z - b.pos('pelvis').z)).toBeLessThan(0.14); b.a.dispose();
  }, 60000);
  it('문짝은 서거나 걷거나 치거나 스킬을 쓸 때 왼손에 쥐여 있고, 서 있을 때 얼굴을 가리지 않는다', () => {
    const b = body(), held = (why: string) => expect(b.pos('hand_l').distanceTo(b.local(b.grip())), why).toBeLessThan(0.2);
    b.step(90); held('서 있을 때'); expect(Math.abs(b.door().position.x)).toBeGreaterThan(0.4); b.step(60, {}, 0.12); held('걸을 때'); b.step(120);
    for (const c of ['ms_boulder', 'mech_mos', 'ms_come', 'ult']) { const s0 = b.now(); for (let i = 0; i < 10; i++) { b.step(9, { cast: { id: c, at: s0 } }); held(`${c} ${i}`); } b.step(140); } b.a.dispose();
  }, 60000);
  it('자리 바꾸기와 궁극기에서 문짝이 몸 앞을 막고, 궁극기는 두 손으로 머리 위까지 든다', () => {
    const b = body(); b.step(90); let s0 = b.now(); b.step(18, { cast: { id: 'mech_mos', at: s0 } }); expect(b.door().position.z).toBeGreaterThan(0.5); expect(Math.abs(b.door().position.x)).toBeLessThan(0.3); b.step(140);
    s0 = b.now(); b.step(21, { cast: { id: 'ult', at: s0 } }); expect(b.door().position.y).toBeGreaterThan(0.5); expect(b.pos('hand_r').y).toBeGreaterThan(1.15); b.step(15, { cast: { id: 'ult', at: s0 } }); expect(b.door().position.y).toBeLessThan(0.3); b.a.dispose();
  }, 60000);
  it('쓰러지면 문짝은 땅에 서고 손에서 놓인다', () => { const b = body(); b.step(60); b.step(150, (q: number) => ({ dead: q })); expect(b.pos('Head').y).toBeLessThan(1.3); expect(b.local(b.door().getWorldPosition(new THREE.Vector3())).y).toBeLessThan(0.25); expect(b.pos('hand_l').distanceTo(b.local(b.grip()))).toBeGreaterThan(0.2); b.a.dispose(); }, 60000);
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(1);
  });
  it('대신 받은 때와 궁극기가 모형에 적힌다', () => {
    const a = createArena({ hero: 'mos', seed: 3, map: 'glacia', teams: { player: ['mos', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'vesper'] } } as never), h = a.heroes[0], fx = new MosFx({ world: new THREE.Group(), unit: 0.1, heightAt: () => 0 } as never), o = new THREE.Object3D(), M = () => { fx.seat(a, bodyOf(a, h)!, o); return o.userData.front as FrontMood; };
    for (const x of a.heroes) { x.ai = false; x.move = { x: 0, y: 0 }; grown(a, x); } a.nextWave = 1e9; for (let i = 0; i < 20; i++) stepArena(a); expect(M().on).toBe(0); expect(M().stood).toBeGreaterThan(5);
    const u = bodyOf(a, h)!, v = bodyOf(a, a.heroes[1])!; v.pos = { x: u.pos.x + STAND.r * 0.5, y: u.pos.y }; hurt(a, v, 50, { hero: 3, uid: null }); expect(M().stood).toBeLessThan(0.1);
    h.cds.fill(0); cast(a, h, 3, { ...u.pos }); for (let i = 0; i < 45; i++) stepArena(a); expect(M().on).toBeGreaterThan(0.9); let low = 9; for (let i = 0; i < 30 * (AHEAD.sec + 5); i++) { stepArena(a); low = Math.min(low, M().slam); } expect(low).toBeLessThan(0.1); expect(M().on).toBe(0);
  }, 60000);
  it('효과가 모든 스킬에서, 우리 것이나 적의 것이나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const foe of [false, true]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new MosFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: foe ? 'velo' : 'mos', seed: 9, map: 'glacia', teams: { player: foe ? ['velo', 'lennox', 'orr'] : ['mos', 'velo', 'lennox'], enemy: foe ? ['mos', 'halvar', 'vesper'] : ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes.find((x) => x.def.key === 'mos')!, u = bodyOf(a, h)!, mate = bodyOf(a, a.heroes.find((x) => x !== h && x.side === h.side)!)!, them = bodyOf(a, a.heroes.find((x) => x.side !== h.side)!)!, home = { x: 1700, y: 520 }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); for (const x of [them, mate, u]) { x.stats.maxHp = x.hp = 1e7; x.cooldown = 1e9; }
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { u.hp = u.stats.maxHp; mate.hp = mate.stats.maxHp; stepArena(a); for (const p of a.fronts) kinds.add(p.kind); if (j % 9 === 0) hurt(a, mate, 30, { hero: them === bodyOf(a, a.heroes[0]) ? 0 : 3, uid: null }); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 2, 3, 0]) { h.cds.fill(0); u.pos = { ...home }; mate.pos = { x: home.x + 120, y: home.y - 40 }; them.pos = { x: home.x + 160, y: home.y + 20 }; expect(cast(a, h, i, { ...(i === 1 ? mate : them).pos }), `${foe} ${lite} ${i} ${castBlock(a, h, i)}`).toBeTruthy(); run(i === 3 ? 260 : 70); }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.fronts.length).toBe(0); sane(); expect(rest(), `${foe} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['rock', 'trade', 'come', 'ahead']) expect(kinds.has(k), k).toBe(true);
  }, 90000);
});
