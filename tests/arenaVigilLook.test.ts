import { grown } from './calmArena';
import * as THREE from 'three';
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { DESIGNS } from '../src/arena/hero/index';
import { VigilFx } from '../src/arena/vigilfx';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 벨켄·레테의 모형·동작·효과 */
const NEW = ['velken', 'lethe'] as const;
const stage = (lite = false) => { const world = new THREE.Group(); return { world, fx: new VigilFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite) }; };
const match = (me: (typeof NEW)[number]) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); a.nextWave = 1e9; for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; } for (const h of a.heroes) grown(a, h);
  for (let i = 0; i < 20; i++) stepArena(a); return a;
};

describe('벨켄·레테의 겉모습', () => {
  it('저마다 제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    const ids = NEW.map((k) => HEROES[k].unitId); for (const f of ['shape', 'moves', 'build'] as const) for (const i of ids) for (const [o, D] of Object.entries(DESIGNS)) if (o !== i) expect(D[f], `${i} ${o} ${f}`).not.toBe(DESIGNS[i][f]);
    for (const i of ids) { for (const [o, H] of Object.entries(HOMES)) if (o !== i) { expect(H, `${i} ${o}`).not.toBe(HOMES[i]); expect(H.act, `${i} ${o}`).not.toBe(HOMES[i].act); } expect(DESIGNS[i].moves.casts.ult).toBeTruthy(); expect(DESIGNS[i].moves.death).toBeTruthy(); }
    for (const k of NEW) for (const [n, s] of HEROES[k].skills.entries()) expect(DESIGNS[HEROES[k].unitId].moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy();
  });
  it('벨켄은 몸이 굵고 무겁게 걷고, 레테는 가늘고 떠 있다', () => {
    const v = DESIGNS.avk_hero, l = DESIGNS.alt_hero; expect(v.tall).toBeGreaterThan(l.tall); expect(v.shape!.upperarm![1]).toBeGreaterThan(1.1); expect(l.shape!.upperarm![1]).toBeLessThan(0.95);
    expect(v.moves.hover ?? 0).toBe(0); expect(v.moves.heft).toBeGreaterThan(0.5); expect(l.moves.hover).toBeGreaterThan(0.1);
  });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    for (const k of NEW) { const g = new THREE.Group(), H = HOMES[HEROES[k].unitId], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number), k).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${k} ${t}`); }); } expect(g.children.length).toBeGreaterThan(3); }
  });
  it('효과가 모든 스킬에서 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const k of NEW) for (const lite of [false, true]) {
      const { world, fx } = stage(lite), a = match(k), h = a.heroes[0], u = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, rest = () => world.children[0].children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length; fx.update(a, real); const base = rest();
      foe.pos = { x: u.pos.x + 120, y: u.pos.y + 10 }; foe.stats.maxHp = foe.hp = 1e7; foe.cooldown = 1e9;
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${k} ${o.type}`); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error(`${k} 흐트러진 자리`); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.vigils) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 1, 0, 2, 3, 0]) { h.cds.fill(0); u.stats.maxHp = u.hp = 1e6; cast(a, h, i, { x: foe.pos.x, y: foe.pos.y }); run(i === 3 ? 150 : 66); }
      if (k === 'velken') { h.cds.fill(0); h.vigil.wait = null; expect(cast(a, h, 0, foe.pos)).toBeTruthy(); run(110); h.cds.fill(0); expect(cast(a, h, 0, foe.pos)).toBeTruthy(); run(50); expect(a.vigils.some((p) => p.kind === 'blow' || p.gone)).toBe(true); }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.vigils.length, k).toBe(0); sane(); expect(rest(), `${k} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['vent', 'blow', 'bombs', 'stoke', 'mount', 'song', 'hush', 'rest', 'night']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
  it('초상과 스킬 그림이 있다', () => { for (const k of NEW) { for (const d of ['wide', 'small']) expect(readFileSync(`public/portraits/${d}/${k}.webp`).length, k).toBeGreaterThan(1000); for (const s of HEROES[k].skills) expect(readFileSync(`src/assets/icons/${s.icon}.webp`).length, s.id).toBeGreaterThan(500); } });
});
