import { grown } from './calmArena';
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { PIKE_TIP, type SurgeMood } from '../src/arena/hero/rahun';
import { readRig } from '../src/arena/hero/rig';
import { RahunFx } from '../src/arena/rahunfx';
import { castBlock } from '../src/arena/castwhy';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 라훈의 모형·동작·귀환·효과. 초상은 arenaHuntLook 이 오리지널을 모두 함께 본다 */
const id = HEROES.rahun.unitId, D = DESIGNS[id];
const body = () => {
  const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), a = new Actor(R, tailor(R, id, 0.3), D.moves), at = { x: 0, y: 0, z: 0, yaw: -Math.PI / 2, pitch: 0, roll: 0, tall: 10 }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } }; let t = 0;
  const step = (n: number, o: object | ((q: number) => object) = {}, go = 0) => { for (let i = 0; i < n; i++) { at.z += go; t += 1 / 60; a.update(u as never, at, t, t, typeof o === 'function' ? o(i / 60) : o); } a.doll.root.updateMatrixWorld(true); }, local = (v: THREE.Vector3) => a.doll.root.worldToLocal(v), pos = (n: string) => local(new THREE.Vector3().setFromMatrixPosition(a.doll.bones.find((o) => o.name === n)!.matrixWorld)), tip = () => a.doll.root.userData.spearTip as THREE.Object3D, spear = () => tip().parent!;
  return { a, step, pos, spear, now: () => t, point: () => local(tip().getWorldPosition(new THREE.Vector3())), grip: () => local(spear().getWorldPosition(new THREE.Vector3())), mood: (m: Partial<SurgeMood>) => { a.doll.root.userData.surge = { dash: 0, pace: 0, hide: 0, ...m }; } };
};
describe('라훈의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.rahun.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy(); expect(D.moves.attacks.length).toBeGreaterThan(1);
  });
  it('곧게 선다: 굽은 데가 없고, 창이 얼굴을 가리지 않는다. 창은 제 키보다 길다', () => {
    expect(D.habit?.hunch ?? 0).toBe(0); const b = body(); b.step(90); expect(Math.abs(b.pos('Head').z - b.pos('pelvis').z)).toBeLessThan(0.14); expect(PIKE_TIP + 0.8).toBeGreaterThan(b.pos('Head').y + 0.2);
    const A = b.grip(), B = b.point(), H = b.pos('Head'); H.y += 0.1; const k = new THREE.Line3(A, B).closestPointToPoint(H, true, new THREE.Vector3()); expect(k.distanceTo(H)).toBeGreaterThan(0.3); b.a.dispose();
  }, 60000);
  it('창은 서거나 달리거나 찌르거나 스킬을 쓸 때 오른손에 쥐여 있다. 던진 동안에만 손에 없다', () => {
    const b = body(), held = (why: string) => expect(b.pos('hand_r').distanceTo(b.grip()), why).toBeLessThan(0.2); b.step(90); held('서 있을 때'); b.step(60, {}, 0.14); held('달릴 때'); b.mood({ dash: 1 }); b.step(60, {}, 0.2); held('질주할 때'); b.mood({}); b.step(120);
    for (const c of ['rh_step', 'mech_rahun', 'rh_clap', 'ult', 'rh_javelin']) { const s0 = b.now(); let gone = 0; for (let i = 0; i < 15; i++) { b.step(3, { cast: { id: c, at: s0 } }); if (b.spear().visible) held(`${c} ${i}`); else gone++; } expect(gone > 0, c).toBe(c === 'rh_javelin'); b.step(200); expect(b.spear().visible).toBe(true); }
    for (const act of D.moves.attacks) { let far = 0; b.a.attack = ((): never => ({ act, at: q / 60 }) as never) as never; let q = 0; for (; q < 30; q++) { b.step(1); far = Math.max(far, b.point().z); } expect(far).toBeGreaterThan(1.6); } b.a.dispose();
  }, 60000);
  it('질주하면 윗몸이 낮아지고, 번개로 흩어지면 보이지 않는다', () => {
    const b = body(); b.step(60, {}, 0.14); const was = b.pos('Head').z - b.pos('pelvis').z; b.mood({ dash: 1 }); b.step(60, {}, 0.14); expect(b.pos('Head').z - b.pos('pelvis').z).toBeGreaterThan(was + 0.1); b.mood({ hide: 1 }); b.step(2); expect(b.a.doll.root.visible).toBe(false); b.mood({}); b.step(2); expect(b.a.doll.root.visible).toBe(true); b.a.dispose();
  }, 60000);
  it('쓰러지면 창을 놓는다', () => { const b = body(); b.step(60); b.step(150, (q: number) => ({ dead: q })); expect(b.pos('Head').y).toBeLessThan(0.6); expect(b.grip().y).toBeLessThan(0.25); expect(b.pos('hand_r').distanceTo(b.grip())).toBeGreaterThan(0.15); b.a.dispose(); }, 60000);
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(1);
  });
  it('효과가 모든 스킬에서, 우리 것이나 적의 것이나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const foe of [false, true]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new RahunFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: foe ? 'velo' : 'rahun', seed: 9, map: 'glacia', teams: { player: foe ? ['velo', 'lennox', 'orr'] : ['rahun', 'velo', 'lennox'], enemy: foe ? ['rahun', 'halvar', 'vesper'] : ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes.find((x) => x.def.key === 'rahun')!, u = bodyOf(a, h)!, them = bodyOf(a, a.heroes.find((x) => x.side !== h.side)!)!, next = bodyOf(a, a.heroes.filter((x) => x.side !== h.side)[1])!, home = { x: 1700, y: 520 }, o = new THREE.Object3D(), rest = () => world.children[0]?.children.filter((q) => !(q as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); for (const x of [them, next, u]) { x.stats.maxHp = x.hp = 1e7; }
      const sane = () => world.traverse((c) => { if (![...c.position.toArray(), ...c.quaternion.toArray(), ...c.scale.toArray()].every(Number.isFinite)) throw new Error(c.type); const q = c as THREE.InstancedMesh; if (q.isInstancedMesh) { expect(q.count).toBeLessThanOrEqual(q.instanceMatrix.count); for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); } });
      let hid = 0, ran = 0; const run = (n: number) => { for (let j = 0; j < n; j++) { h.attack = true; h.focus = them.uid; for (const x of [u, them, next]) x.hp = x.stats.maxHp = 1e7; stepArena(a); for (const p of a.surges) kinds.add(p.kind); fx.seat(a, u, o); const m = o.userData.surge as SurgeMood; hid += m.hide; ran += m.dash; if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 2, 3, 0]) { h.cds.fill(0); u.pos = { ...home }; them.pos = { x: home.x + 60, y: home.y + 20 }; next.pos = { x: home.x + 130, y: home.y - 30 }; expect(cast(a, h, i, { ...them.pos }), `${foe} ${lite} ${i} ${castBlock(a, h, i)}`).toBeTruthy(); run(i === 2 ? 130 : 100); }
      expect(hid).toBeGreaterThan(30); expect(ran).toBeGreaterThan(60); h.attack = false; for (let j = 0; j < 160; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.surges.length).toBe(0); sane(); expect(rest(), `${foe} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['spear', 'trail', 'run', 'clap', 'bolts']) expect(kinds.has(k), k).toBe(true);
  }, 90000);
});
