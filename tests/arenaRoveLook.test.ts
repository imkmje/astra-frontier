import { grown } from './calmArena';
import * as THREE from 'three';
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { HOMES } from '../src/arena/hero/home';
import { DESIGNS } from '../src/arena/hero/index';
import { DEAD_AT, LASSO_AT, NOON_AT } from '../src/arena/hero/kaya';
import { REVEL_AT, SWAP_AT, TOSS_AT, WHIRL_SEC } from '../src/arena/hero/muyoung';
import { CUTS } from '../src/arena/hero/sigur';
import { EYE, LASSO, NOON, REVEL, TOSS, TREE, TURN, WHIRLING } from '../src/arena/rove';
import { RoveFx } from '../src/arena/rovefx';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 카야·무영·시구르의 모형·동작·효과 (1.5.0) */
const NEW = ['kaya', 'muyoung', 'sigur'] as const;
const stage = (lite = false) => { const world = new THREE.Group(); return { world, fx: new RoveFx({ world, unit: 0.1, heightAt: () => 0 } as never, lite) }; };
const match = (me: (typeof NEW)[number], foe: string = 'halvar') => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never); a.nextWave = 1e9; for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; } for (const h of a.heroes) grown(a, h);
  for (let i = 0; i < 20; i++) stepArena(a); return a;
};

describe('카야·무영·시구르의 겉모습', () => {
  it('저마다 제 모형·동작·귀환이 있고, 빌려 쓰지 않는다', () => {
    const ids = NEW.map((k) => HEROES[k].unitId); for (const f of ['shape', 'moves'] as const) expect(new Set(ids.map((i) => DESIGNS[i][f])).size).toBe(3);
    for (const i of ids) { for (const [o, H] of Object.entries(HOMES)) if (o !== i) expect(H, `${i} ${o}`).not.toBe(HOMES[i]); expect(DESIGNS[i].moves.casts.ult).toBeTruthy(); } expect(DESIGNS.sg_hero.moves.casts.sg_back).toBeTruthy(); expect(DESIGNS.sg_hero.moves.attacks.length).toBe(4);
    const t = ids.map((i) => DESIGNS[i].tall); expect(Math.max(...t) / Math.min(...t)).toBeGreaterThan(1.25);
  });
  it('동작이 규칙의 시각과 맞는다', () => {
    expect(LASSO_AT).toBeLessThan(LASSO.late); expect(TOSS_AT).toBeLessThan(TOSS.late); expect(DEAD_AT).toBeCloseTo(EYE.aim); expect(REVEL_AT).toBeCloseTo(REVEL.late); expect(WHIRL_SEC).toBeCloseTo(WHIRLING.sec); expect(Math.abs(SWAP_AT - TURN.late)).toBeLessThan(0.06); expect(CUTS).toEqual(TREE.cuts); expect(NOON_AT.length).toBe(NOON.n); NOON_AT.forEach((t, i) => expect(t).toBeCloseTo(NOON.late + i * NOON.every));
  });
  it('귀환 물건은 어느 때나 자리가 멀쩡하다', () => {
    for (const k of NEW) { const g = new THREE.Group(), f = HOMES[HEROES[k].unitId].build(g), hit = new Set<number>(); let was = 0; for (let t = 0; t <= 5.6; t += 1 / 30) { f(t, { hit: (s) => { const y = was < s && t >= s; if (y) hit.add(s); return y; }, tick: () => true, puff: (_, at, z) => expect([...at, z].every(Number.isFinite)).toBe(true) }); was = t; g.traverse((o) => { if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${k} ${t}`); }); } expect(g.children.length).toBeGreaterThan(3); }
  });
  it('쓴 탈과 손에 없는 도끼가 몸에 전해지고, 되부르기는 다른 동작이다', () => {
    const m = match('muyoung'), root = new THREE.Object3D(), { fx } = stage(); m.heroes[0].rove.mask = 2; fx.seat(m, bodyOf(m, m.heroes[0])!, root); expect(root.userData.mask).toBe(2);
    const a = match('sigur'), h = a.heroes[0], u = bodyOf(a, h)!, r = new THREE.Object3D(); fx.seat(a, u, r); expect(r.userData.axeOut).toBe(false);
    expect(cast(a, h, 0, { x: u.pos.x + 150, y: u.pos.y })).toBeTruthy(); fx.seat(a, u, r); expect(r.userData.axeOut).toBe(true); expect(r.userData.castAs).toBeUndefined();
    for (let i = 0; i < 40; i++) stepArena(a); expect(cast(a, h, 0, u.pos)).toBeTruthy(); fx.seat(a, u, r); expect(r.userData.castAs).toEqual({ mech_sigur: 'sg_back' }); for (let i = 0; i < 40; i++) stepArena(a); fx.seat(a, u, r); expect(r.userData.axeOut).toBe(false);
  });
  it('효과가 모든 스킬에서 멀쩡하고, 다 쓰면 치워진다', () => {
    let real = 0; const kinds = new Set<string>();
    for (const k of NEW) for (const lite of [false, true]) {
      const { world, fx } = stage(lite), a = match(k), h = a.heroes[0], u = bodyOf(a, h)!, rest = () => world.children[0].children.filter((o) => !(o as THREE.InstancedMesh).isInstancedMesh).length; fx.update(a, real); const base = rest();
      const sane = () => world.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${k} ${o.type}`); const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error(`${k} 흐트러진 자리`); });
      for (const i of [0, 1, 0, 2, 3, 0]) { h.cds.fill(0); u.stats.maxHp = u.hp = 1e6; cast(a, h, i, { x: u.pos.x + 120, y: u.pos.y + 10 }); for (let j = 0; j < 66; j++) { stepArena(a); for (const p of a.roves) kinds.add(p.kind); if (j % 3 === 0) fx.update(a, real += 0.1); if (j % 11 === 0) sane(); } }
      for (let j = 0; j < 460; j++) { stepArena(a); if (j % 5 === 0) fx.update(a, real += 0.1); } expect(a.roves.length, k).toBe(0); sane(); expect(rest(), `${k} ${lite}`).toBeLessThanOrEqual(base); fx.dispose(); expect(world.children.length).toBe(0);
    }
    for (const k of ['lasso', 'smoke', 'aim', 'noon', 'turn', 'whirl', 'toss', 'revel', 'axe', 'back', 'chop', 'timber', 'tree']) expect(kinds.has(k), k).toBe(true);
  }, 60000);
  it('탈을 바꾸는 그림의 빛깔과 초상 그림이 있다', () => { for (const k of NEW) expect(readFileSync(`public/portraits/wide/${k}.webp`).length).toBeGreaterThan(1000); });
});
