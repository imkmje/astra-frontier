import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { DESIGNS } from '../src/arena/hero/index';
import { boltWord } from '../src/arena/bolt';
import { IrmaFx } from '../src/arena/irmafx';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 이르마의 모형·동작·귀환·효과 */
const id = HEROES.irma.unitId, D = DESIGNS[id];
describe('이르마의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.irma.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy();
  });
  it('곧게 선다: 굽은 데가 없고 앞으로 기울지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.poise!).toBeGreaterThan(0.8); });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서 우리 것이나 적의 것이나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const foeSide of [false, true]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new IrmaFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: foeSide ? 'halvar' : 'irma', seed: 9, map: 'glacia', teams: foeSide ? { player: ['halvar', 'orr', 'velo'], enemy: ['irma', 'velo', 'lennox'] } : { player: ['irma', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.level = 10; } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes.find((o) => o.def.key === 'irma')!, u = bodyOf(a, h)!, foes = a.heroes.filter((o) => o.side !== h.side).map((o) => bodyOf(a, o)!), home = { ...u.pos }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; fx.update(a, real); const base = rest(); for (const v of [u, ...foes]) { v.stats.maxHp = v.hp = 1e7; v.cooldown = 1e9; }
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.bolts) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } }, line = () => { u.pos = { ...home }; foes.forEach((v, i) => { v.pos = { x: home.x + (h.side === 'player' ? 1 : -1) * (150 + i * 30), y: home.y + 20 * (i - 1) }; }); };
      for (const i of [0, 1, 0, 2, 3]) { h.cds.fill(0); line(); if (h.stock) h.stock.fill(9); cast(a, h, i, { ...foes[0].pos }); run(i === 3 ? 190 : 50); }
      expect(foes.some((v) => boltWord(a, v)?.includes('벼락 기록'))).toBe(true);
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } sane(); a.bolts.length = 0; fx.update(a, real += 0.1); expect(rest(), `${foeSide} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['rod', 'strike', 'surge', 'sky']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
  it('모인 번개의 수만큼 피뢰침의 고리가 켜진다', () => {
    const world = new THREE.Group(), fx = new IrmaFx({ world, unit: 0.1, heightAt: () => 0 } as never), a = createArena({ hero: 'irma', seed: 9, map: 'glacia', teams: { player: ['irma', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.level = 10; } for (let i = 0; i < 20; i++) stepArena(a);
    const h = a.heroes[0], u = bodyOf(a, h)!; cast(a, h, 0, { x: u.pos.x + 200, y: u.pos.y }); for (let i = 0; i < 30; i++) stepArena(a); const rod = a.bolts.find((p) => p.kind === 'rod')!; expect(rod).toBeTruthy();
    const lit = () => world.children[0].children.filter((o) => (o as THREE.InstancedMesh).isInstancedMesh && ((o as THREE.InstancedMesh).material as THREE.Material).type === 'MeshBasicMaterial' && !((o as THREE.InstancedMesh).material as THREE.Material).transparent).reduce((n, o) => n + (o as THREE.InstancedMesh).count, 0);
    for (const n of [0, 2, 5]) { rod.n = n; fx.update(a, 1 + n); expect(lit()).toBe(n); } expect(world.getObjectsByProperty('isLight', true)).toEqual([]); fx.dispose();
  });
});
