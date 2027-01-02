import { grown } from './calmArena';
import { readFileSync } from 'fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { linkGeo } from '../src/arena/hero/tarae';
import { readRig } from '../src/arena/hero/rig';
import { TaraeFx } from '../src/arena/taraefx';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 타래의 모형·동작·귀환·효과. 초상은 arenaHuntLook 이 오리지널을 모두 함께 본다 */
const id = HEROES.tarae.unitId, D = DESIGNS[id];
describe('타래의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.tarae.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy();
  });
  it('곧게 선다: 굽은 데가 없고 앞으로 기울지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.poise!).toBeGreaterThan(0.8); });
  it('서 있을 때도, 걸을 때도, 어떤 기술을 쓸 때도 줄 손잡이가 손에서 떨어지지 않는다', () => {
    const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), a = new Actor(R, tailor(R, id, 0.3), D.moves), at = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 10 }, u = { uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null as unknown, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 } }, hand = a.doll.bones.find((o) => o.name === 'hand_r')!, p = new THREE.Vector3(), q = new THREE.Vector3();
    let t = 0, far = 0, loose = 0, moved = 0; const g0 = new THREE.Vector3(); const step = (go: number) => { at.x += go; t += 1 / 60; a.update(u as never, at, t, t); a.doll.root.updateMatrixWorld(true); const grip = a.doll.root.userData.tarGrip as THREE.Object3D; const d = p.setFromMatrixPosition(grip.matrixWorld).distanceTo(q.setFromMatrixPosition(hand.matrixWorld)) / a.doll.root.scale.x; far = Math.max(far, d); if (d > 0.135) loose++; const g = a.doll.root.worldToLocal(p.clone()); if (u.cast) moved = Math.max(moved, g.distanceTo(g0)); else g0.copy(g); };
    for (const go of [0, 0.1]) { for (let i = 0; i < 40; i++) step(go); for (const c of Object.keys(D.moves.casts)) { u.cast = { id: c, at: t }; for (let i = 0; i < 118; i++) step(go); } }
    expect(moved).toBeGreaterThan(0.3); /* 기술 동작이 정말로 나왔는지 */ expect(far).toBeLessThan(0.22); /* 숨쉬기의 우연에 따라 0.176~0.203 */ expect(loose).toBeLessThan(6); a.dispose(); // 손목에서 손바닥까지의 길이 그대로
  }, 60000);
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서, 줄이 걸렸을 때나 말뚝에 매였을 때나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>(), ends = new Set<string>();
    for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new TaraeFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: 'tarae', seed: 9, map: 'glacia', teams: { player: ['tarae', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes[0], u = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, pal = bodyOf(a, a.heroes[1])!, home = { ...u.pos }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); foe.stats.maxHp = foe.hp = pal.stats.maxHp = pal.hp = 1e7; foe.cooldown = pal.cooldown = 1e9;
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.tows) { kinds.add(p.kind); if (p.end) ends.add(p.end); } if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const [i, who] of [[0, foe], [2, foe], [0, pal], [1, foe], [0, null], [3, foe]] as const) { h.cds.fill(0); u.pos = { ...home }; foe.pos = { x: home.x + 150, y: home.y + 10 }; pal.pos = { x: home.x + 60, y: home.y + 170 }; u.stats.maxHp = u.hp = 1e6; h.move = who === pal ? { x: 0.8, y: -0.4 } : { x: 0, y: 0 }; cast(a, h, i, who ? { ...who.pos } : { x: home.x - 90, y: home.y - 260 }); run(i === 3 ? 300 : 110); }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.tows.length).toBe(0); sane(); expect(rest(), `${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['hook', 'rope', 'swing', 'stake', 'haul']) expect(kinds.has(k), k).toBe(true); for (const k of ['catch', 'miss', 'reel']) expect(ends.has(k), k).toBe(true);
  }, 60000);
  it('우리 줄과 적의 줄은 색 말고 모양도 다르다', () => { const n = (b: boolean) => { const g = linkGeo(b), v = g.attributes.position; let far = 0; for (let i = 0; i < v.count; i++) far = Math.max(far, Math.hypot(v.getX(i), v.getY(i))); g.dispose(); return far; }; expect(n(false)).toBeLessThan(1.4); expect(n(true)).toBeGreaterThan(1.8); }); // 적의 줄에는 가시가 있다
});
