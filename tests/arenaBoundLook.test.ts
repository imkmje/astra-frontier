import { grown } from './calmArena';
import * as THREE from 'three';
import { existsSync, readFileSync, statSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { BoundFx } from '../src/arena/boundfx';
import { RING } from '../src/arena/bound';
import { HOMES } from '../src/arena/hero/home';
import { DESIGNS } from '../src/arena/hero/index';
import { HEROES } from '../src/arena/heroes';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 아레의 모형·동작·귀환·효과 */
const id = HEROES.arae.unitId, D = DESIGNS[id];
describe('아레의 겉모습', () => {
  it('제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    for (const f of ['shape', 'moves', 'build'] as const) for (const [o, x] of Object.entries(DESIGNS)) if (o !== id) expect(x[f], `${o} ${f}`).not.toBe(D[f]);
    for (const [o, H] of Object.entries(HOMES)) if (o !== id) { expect(H, o).not.toBe(HOMES[id]); expect(H.act, o).not.toBe(HOMES[id].act); }
    for (const [n, s] of HEROES.arae.skills.entries()) expect(D.moves.casts[n === 3 ? 'ult' : s.icon], s.id).toBeTruthy(); expect(D.moves.death).toBeTruthy(); expect(D.moves.attacks.length).toBe(2);
  });
  it('상처럼 곧게 서고, 사람보다 크며, 걸을 때도 윗몸이 흔들리지 않는다', () => { expect(D.habit?.hunch ?? 0).toBe(0); expect(D.moves.hover ?? 0).toBe(0); expect(D.moves.lean ?? 0).toBe(0); expect(D.moves.poise!).toBeGreaterThan(0.9); expect(D.tall).toBeGreaterThan(DESIGNS[HEROES.doha.unitId].tall); });
  it('동작이 매끄럽게 이어진다: 처음과 끝에서 몸이 튀지 않고, 한 토막 사이에 크게 꺾이지 않는다', () => {
    for (const [k, c] of [...Object.entries(D.moves.casts), ...D.moves.attacks.map((x, i) => [`평타${i}`, x] as const)]) { const end = c.keys[c.keys.length - 1][0], rest = c.bend!(9) as Record<string, number[]>; let was = c.bend!(0) as Record<string, number[]>;
      for (const t of [0, end]) for (const [b, v] of Object.entries(c.bend!(t) as Record<string, number[]>)) v.forEach((x, i) => expect(Math.abs(x - (rest[b]?.[i] ?? 0)), `${k} ${b} ${t}`).toBeLessThan(0.12));
      for (let t = 1 / 60; t <= end; t += 1 / 60) { const now = c.bend!(t) as Record<string, number[]>; for (const b of Object.keys(now)) now[b].forEach((x, i) => { expect(Number.isFinite(x)).toBe(true); expect(Math.abs(x - (was[b]?.[i] ?? 0)), `${k} ${b} ${t.toFixed(2)}`).toBeLessThan(0.42); }); was = now; } }
  });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    const g = new THREE.Group(), H = HOMES[id], f = H.build(g); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => was < s && t >= s, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; for (const v of Object.values(H.body(t))) expect(Number.isFinite(v as number)).toBe(true); g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${t}`); }); } expect(g.children.length).toBeGreaterThan(3);
  });
  it('효과가 모든 스킬에서, 우리 것이든 적의 것이든 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>(), broke = new Set<boolean>();
    for (const own of [true, false]) for (const lite of [false, true]) {
      const world = new THREE.Group(), fx = new BoundFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite), a = createArena({ hero: own ? 'arae' : 'velo', seed: 9, map: 'glacia', teams: { player: [own ? 'arae' : 'velo', 'orr', 'lennox'], enemy: [own ? 'halvar' : 'arae', 'orr', 'velo'] } } as never); a.nextWave = 1e9;
      for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; grown(a, o); } for (let i = 0; i < 20; i++) stepArena(a);
      const h = a.heroes[own ? 0 : 3], u = bodyOf(a, h)!, o = a.heroes[own ? 3 : 0], foe = bodyOf(a, o)!, home = { ...bodyOf(a, a.heroes[0])!.pos }, rest = () => world.children[0]?.children.filter((x) => !(x as THREE.InstancedMesh).isInstancedMesh).length ?? 0; u.pos = { ...home }; fx.update(a, real); const base = rest(); foe.stats.maxHp = foe.hp = 1e7; foe.cooldown = 1e9;
      const sane = () => world.traverse((x) => { if (![...x.position.toArray(), ...x.quaternion.toArray(), ...x.scale.toArray()].every(Number.isFinite)) throw new Error(x.type); const q = x as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); });
      const run = (n: number) => { for (let j = 0; j < n; j++) { stepArena(a); for (const p of a.bounds) { kinds.add(p.kind); if (p.kind === 'ring' && p.gone) broke.add(p.broke); } if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } };
      for (const i of [0, 2, 1, 3, 3, 3]) { h.cds.fill(0); u.pos = { ...home }; foe.pos = { x: home.x + 110, y: home.y + 10 }; u.stats.maxHp = u.hp = 1e6; cast(a, h, i, i === 3 && kinds.has('ring') && !broke.has(false) ? { x: home.x - 200, y: home.y } : { ...foe.pos }); run(i === 3 ? 34 : 50);
        if (i === 3) { const p = a.bounds.find((x) => x.kind === 'ring' && x.foe !== null && !x.gone); if (p && lite) for (const s of p.posts) { const t = a.b.units.find((x) => x.uid === s)!; if (t.side === u.side) continue; t.hp = 1; break; } run(120); } }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.bounds.length).toBe(0); sane(); expect(rest(), `${own} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['line', 'stone', 'push', 'ring']) expect(kinds.has(k), k).toBe(true); expect(RING.posts).toBeGreaterThan(5);
  }, 60000);
  it('초상이 있고, 가로 초상은 파일이 있을 때만 쓴다', () => { for (const p of ['', 'small/']) expect(statSync(`public/portraits/${p}arae.webp`).size).toBeGreaterThan(1000); expect(/WIDE = new Set\(\[([^\]]*)\]/.exec(readFileSync('src/arena/UltCut.tsx', 'utf8'))![1].includes("'arae'")).toBe(existsSync('public/portraits/wide/arae.webp')); });
});
