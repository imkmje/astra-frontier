import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BasicFx } from '../src/arena/basicfx';
import { CLASS_RULE } from '../src/arena/classes';
import type { ClassKey, HeroKey } from '../src/arena/heroes';
import { LinksFx } from '../src/arena/linksfx';
import { bodyOf, boost, hurt, seen, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { charged } from '../src/arena/trait';
import { TRAIT_FX, TraitFx, traitWord } from '../src/arena/traitfx';

/** 병과의 힘의 그림 (traitfx.ts). 규칙은 arena.test.ts 가 본다 */
const stage = () => { const world = new THREE.Group(); return { world, st: { world, unit: 0.1, heightAt: () => 0, puff: () => {} } as never }; };
const NONE = { shells: 0, marks: 0, barbs: 0 };
/** 내 영웅이 me 이고, 적 셋 가운데 첫째만 곁에 선 판 */
function field(me: HeroKey, mate: HeroKey = 'lethe', foe: HeroKey = 'halvar'): { a: ArenaState; h: ArenaState['heroes'][number]; u: NonNullable<ReturnType<typeof bodyOf>>; v: NonNullable<ReturnType<typeof bodyOf>>; m: NonNullable<ReturnType<typeof bodyOf>> } {
  const a = createArena({ hero: me, seed: 4, map: 'horizon', teams: { player: [me, mate, 'velo'], enemy: [foe, 'orr', 'grida'] } } as never); a.nextWave = 1e9; for (let i = 0; i < 10; i++) stepArena(a);
  a.heroes.forEach((o, i) => { o.ai = o.auto = false; o.move = { x: 0, y: 0 }; const b = bodyOf(a, o)!; b.cooldown = 1e9; b.stats.maxHp = b.hp = 4000; b.pos = i === 0 ? { x: 1760, y: 520 } : i === 1 ? { x: 1800, y: 570 } : i === 3 ? { x: 1900, y: 520 } : { x: i < 3 ? 400 : 3600, y: 520 }; }); stepArena(a);
  const at = (i: number) => bodyOf(a, a.heroes[i])!; return { a, h: a.heroes[0], u: at(0), v: at(3), m: at(1) };
}
const cls = (h: ArenaState['heroes'][number], c: ClassKey) => { h.def = { ...h.def, cls: c }; };
const sane = (w: THREE.Object3D) => w.traverse((o) => { const q = o as THREE.InstancedMesh; if (q.isInstancedMesh) for (let i = 0; i < q.count * 16; i++) if (!Number.isFinite(q.instanceMatrix.array[i])) throw new Error('흐트러진 자리'); const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined; if (g?.isInstancedBufferGeometry) for (const k of ['iA', 'iB', 'iC', 'iD']) { const t = g.attributes[k]; for (let i = 0; i < g.instanceCount * t.itemSize; i++) if (!Number.isFinite(t.array[i])) throw new Error(k); } });

describe('병과의 힘의 그림', () => {
  for (const lite of [false, true]) it(`여섯 힘이 저마다 그려지고, 끝나면 걷히고, 버리면 아무것도 남지 않는다${lite ? ' (절약)' : ''}`, () => {
    const { world, st } = stage(), fx = new TraitFx(st, lite), { a, h, u, v, m } = field('lennox'); let real = 0; const draw = () => { fx.update(a, real += 0.03); sane(world); return fx.load; }, run = (n: number) => { for (let i = 0; i < n; i++) stepArena(a); };
    expect(draw()).toEqual(NONE); expect(world.children.length).toBe(1); const parts = world.children[0].children.length;
    cls(h, 'vanguard'); h.lastHit = -99; charged(a, h); run(3); expect(draw()).toEqual({ ...NONE, shells: 1 }); run(Math.ceil(CLASS_RULE.vanguard.sec * 60) + 5); expect(draw()).toEqual(NONE);
    cls(h, 'bulwark'); h.trait.bearAt = a.b.time; h.trait.bearTo = 1; run(2); expect(draw().marks).toBe(2); run(30); expect(draw()).toEqual(NONE);
    cls(h, 'hunter'); v.hp = 900; expect(draw().marks).toBe(1); let most = 0; h.move = { x: 0.7, y: 0 }; for (let i = 0; i < 30; i++) { run(1); most = Math.max(most, draw().marks); } expect(most).toBeGreaterThan(6); expect(most).toBeLessThanOrEqual(TRAIT_FX.marks); h.move = { x: 0, y: 0 }; v.hp = v.stats.maxHp; run(60); expect(draw()).toEqual(NONE);
    cls(h, 'marksman'); h.trait.pips = CLASS_RULE.marksman.hits; hurt(a, v, 20, { hero: 0, uid: u.uid, basic: true }); expect(h.trait.pips).toBe(0); expect(draw().marks).toBe(1); run(40); expect(draw()).toEqual(NONE);
    cls(h, 'controller'); const i = a.info.get(v.uid)!; i.snare = { hero: 0, at: a.b.time, until: a.b.time + 4 }; run(20); expect(draw()).toEqual({ shells: 0, marks: 1, barbs: 3 }); expect(traitWord(a, v)).toBe('옥죄기');
    hurt(a, v, 20, { hero: 1, uid: m.uid }); expect(i.snare).toBeUndefined(); run(2); expect(draw()).toEqual({ ...NONE, barbs: 6 }); run(40); expect(draw()).toEqual(NONE); expect(traitWord(a, v)).toBe('');
    i.snare = { hero: 0, at: a.b.time, until: a.b.time + 0.4 }; run(5); draw(); let burst = 0; for (let j = 0; j < 40; j++) { run(1); burst = Math.max(burst, draw().barbs); } expect(burst).toBe(3); // 저절로 사라질 때는 튀지 않는다
    boost(a, a.heroes[1], 'care', 1, { speed: 0.1 }); run(10); expect(draw()).toEqual({ ...NONE, marks: 1 }); run(70); expect(draw()).toEqual(NONE);
    expect(world.children[0].children.length).toBe(parts); fx.dispose(); expect(world.children.length).toBe(0);
  });
  it('안 보이는 적의 것은 그리지 않는다', () => {
    const { world, st } = stage(), fx = new TraitFx(st), { a, h, v } = field('lennox', 'lethe', 'velo'); cls(a.heroes[3], 'vanguard'); cls(h, 'hunter'); a.heroes[3].lastHit = -99; v.pos = { x: 3500, y: 520 }; for (let i = 0; i < 60; i++) stepArena(a);
    charged(a, a.heroes[3]); v.hp = 500; boost(a, a.heroes[3], 'care', 2, { speed: 0.1 }); a.info.get(v.uid)!.snare = { hero: 0, at: a.b.time, until: a.b.time + 4 }; stepArena(a); expect(seen(a, 'player', v)).toBe(false); fx.update(a, 1); expect(fx.load).toEqual(NONE); fx.dispose(); void world;
  });
  it('남의 사냥감은 그리지 않는다: 추격의 자국은 내 영웅의 것만', () => {
    const { st } = stage(), fx = new TraitFx(st), { a, h, v } = field('lethe', 'lennox'); cls(h, 'support'); cls(a.heroes[1], 'hunter'); v.hp = 500; stepArena(a); fx.update(a, 1); expect(fx.load).toEqual(NONE); fx.dispose();
  });
  it('선봉의 보호막은 한 번만 그린다: 고치의 껍질이 겹치지 않는다', () => {
    const { world, st } = stage(), fx = new LinksFx(st), { a, h } = field('lennox'), shells = () => { let n = 0; world.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.renderOrder === 7) n++; }); return n; };
    cls(h, 'vanguard'); h.lastHit = -99; charged(a, h); stepArena(a); fx.update(a, 1); expect(shells()).toBe(0); delete a.info.get(bodyOf(a, h)!.uid)!.cocoon!.brunt; fx.update(a, 1.1); expect(shells()).toBe(1); fx.dispose();
  });
  it('벼린 탄은 눈금이 다 찬 동안, 영웅이나 괴수에게 가는 것만 굵다', () => {
    const { st } = stage(), fx = new BasicFx(st), { a, h, u, v } = field('lennox'), body = new THREE.Group(), tip = new THREE.Object3D(); body.userData.tip = tip; body.add(tip); fx.seat(a, u, body); u.stats.attackRange = 400;
    const P = { id: 9001, ownerUid: u.uid, side: 'player', pos: { x: 1820, y: 520 }, from: { ...u.pos }, target: { ...v.pos }, targetUid: v.uid, damage: u.stats.attackDamage, impacted: false, def: {} }, wide = (pips: number, foe = v.uid) => { h.trait.pips = pips; a.b.projectiles = [{ ...P, id: P.id++, targetUid: foe } as never]; fx.update(a, 1); fx.update(a, 1.01); const n = fx.load.marks; a.b.projectiles = []; fx.update(a, 9); fx.update(a, 12); return n; };
    const thin = wide(3), keen = wide(4); expect(thin).toBeGreaterThan(0); expect(keen).toBe(thin + 2); expect(wide(4, a.cores.enemy.uid)).toBe(thin); fx.dispose();
  });
});
