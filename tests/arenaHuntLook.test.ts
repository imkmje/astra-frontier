import { grown } from './calmArena';
import * as THREE from 'three';
import { existsSync, readFileSync, statSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { DESIGNS } from '../src/arena/hero/index';
import { gain, TROPHIES } from '../src/arena/hunt';
import { HuntFx } from '../src/arena/huntfx';
import { ORIGINALS } from '../src/arena/originals';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 도하의 모형·동작·귀환·효과와, 아레나 오리지널이 갖춰야 할 그림 */
const id = HEROES.doha.unitId, D = DESIGNS[id];
describe('도하의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.doha.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); for (const k of ['dh_drop', 'dh_back']) expect(D.moves.casts[k], k).toBeTruthy(); expect(D.moves.death).toBeTruthy();
  });
  it('곧게 서고, 땅을 딛고 걷는다: 굽은 데가 없고, 윗몸을 굳힌 채 떠서 뛰지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean!).toBeLessThan(0.05); expect(D.moves.run).toBe('walk'); expect(D.moves.poise!).toBeGreaterThan(0.4); expect(D.moves.poise!).toBeLessThan(0.75); });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서, 전리품이 없을 때나 다 있을 때나 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const all of [false, true]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new HuntFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: 'doha', seed: 9, map: 'glacia', teams: { player: ['doha', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes[0], u = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, home = { ...u.pos }, rest = () => world.children[0]?.children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length ?? 0; if (all) for (const k of TROPHIES) expect(gain(a, h, k)).toBe(true); fx.update(a, real); const base = rest(); foe.stats.maxHp = foe.hp = 1e7; foe.cooldown = 1e9;
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(o.type); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.hunts) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 0, 2, 3, 0]) { h.cds.fill(0); u.pos = { ...home }; foe.pos = { x: home.x + 150, y: home.y + 10 }; u.stats.maxHp = u.hp = 1e6; cast(a, h, i, { ...foe.pos }); run(i === 3 ? 150 : 66); }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.hunts.length).toBe(0); sane(); expect(rest(), `${all} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['thrust', 'hook', 'acid', 'vault', 'spear', 'drop', 'gain']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
  it('아레나 오리지널마다 초상이 있다. 가로 초상이 없으면 세로 초상으로 대신한다', () => {
    const cut = readFileSync('src/arena/UltCut.tsx', 'utf8'); expect(ORIGINALS.size).toBeGreaterThan(0);
    for (const k of ORIGINALS.keys()) { for (const p of ['', 'small/']) expect(statSync(`public/portraits/${p}${k}.webp`).size, k).toBeGreaterThan(1000); expect(/WIDE = new Set\(\[([^\]]*)\]/.exec(cut)![1].includes(`'${k}'`), k).toBe(existsSync(`public/portraits/wide/${k}.webp`)); }
  });
});
