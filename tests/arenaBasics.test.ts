import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'fs';
import { FORM_LIST, KIND, formsGeometry } from '../src/arena/basicart';
import { BASICS, BLOW, BasicFx, mightOf } from '../src/arena/basicfx';
import { SWING } from '../src/arena/hero/actor';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { bodyOf, look, strike, type ArenaState } from '../src/arena/rules';
import { MAP_W } from '../src/arena/map';
import { createArena, stepArena } from '../src/arena/sim';
import { unitById } from '../src/data/roster';

/** 두 영웅이 마주 선 판. 다른 넷과 병사는 멀리 치운다 */
const face = (me: HeroKey, foe: HeroKey = 'lennox') => {
  const a = createArena({ hero: me, seed: 9, teams: { player: [me, 'velo', 'halvar'], enemy: [foe, 'bran', 'skadi'] } }); for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; } a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9;
  const u = bodyOf(a, a.heroes[0])!, t = bodyOf(a, a.heroes[3])!, x = MAP_W / 2, y = 500; a.heroes.forEach((h, i) => { const q = bodyOf(a, h)!; q.cooldown = 1e9; q.pos = i === 0 ? { x, y } : i === 3 ? { x: x + Math.min(120, HEROES[me].range * 0.8), y } : { x: 300 + i * 40, y }; }); t.hp = t.stats.maxHp = 9000; look(a); return { a, u, t };
};
/** 장면 하나와 영웅마다 손이 달린 빈 몸 */
const scene = (a: ArenaState, lite = false) => {
  const world = new THREE.Scene(), puffs: string[] = [], fx = new BasicFx({ world, unit: 0.05, heightAt: () => 0, puff: (k: string) => { puffs.push(k); } } as never, lite);
  for (const h of a.heroes) { const u = bodyOf(a, h)!, root = new THREE.Group(), hand = new THREE.Object3D(); hand.name = 'hand_r'; hand.position.set(1, 5, 0); root.position.set(u.pos.x * 0.05, 0, u.pos.y * 0.05); root.add(hand); fx.seat(a, u, root); } return { world, fx, puffs };
};
/** 한 번 치고 닿을 때까지: 날아가는 동안과 닿은 뒤에 그린 수 */
const blow = (me: HeroKey, before?: (z: ReturnType<typeof face>) => void, lite = false) => {
  const z = face(me), { fx, world } = scene(z.a, lite); let real = 0; const draw = () => { fx.update(z.a, real); real += 1 / 30; }; draw(); before?.(z); z.u.cooldown = 0; expect(strike(z.a, z.u, z.t), me).toBe(true); draw(); const fly = fx.load; let land = 0, most = 0;
  for (let n = 0; n < 24; n++) { stepArena(z.a); z.a.b.units.forEach((q) => { q.cooldown = 1e9; }); draw(); land = Math.max(land, fx.load.hits); most = Math.max(most, fx.load.marks); } fx.dispose(); return { fly, land, most, left: world.children.length };
};

describe('평타의 그림', () => {
  it('영웅 모두에게 닿는 자국이 있고, 쏘는 영웅은 날아가는 것이 있다', () => {
    const own = new Set<HeroKey>(['veil', 'volkova', 'aster', 'rien']); // 제 탄을 따로 그리는 영웅
    for (const k of HERO_KEYS) {
      const B = BASICS[k], d = unitById.get(HEROES[k].unitId)!.projectile, melee = !!d.cleave || d.speed <= 0; expect(B, k).toBeTruthy(); if (B.form) expect(FORM_LIST, k).toContain(B.form);
      if (!melee && !own.has(k)) expect(!!(B.form || B.wisp || B.line), HEROES[k].name).toBe(true);
    }
    const shots = HERO_KEYS.map((k) => BASICS[k]).filter((B) => B.form || B.wisp || B.line); expect(new Set(shots.map((B) => `${B.form}/${B.wisp}`)).size).toBeGreaterThan(24); // 다 같은 빛줄기가 아니다
  });
  it('치면 탄이 보이고, 닿으면 자국이 뜨고, 다 치워진다', () => {
    for (const k of HERO_KEYS) { const r = blow(k); expect(r.land, HEROES[k].name).toBeGreaterThan(0); expect(r.left).toBe(0); if (BASICS[k].form) expect(r.fly.forms, k).toBeGreaterThanOrEqual(k === 'janu' ? 0 : 1); }
  });
  it('센 평타는 보통 평타보다 크게 그린다: 잔여 출력과 자르칸의 넷째 주먹', () => {
    expect(mightOf(100, 100)).toBe(0); expect(mightOf(140, 100)).toBe(1); expect(mightOf(120, 100)).toBeGreaterThan(0.2);
    expect(blow('lennox', (z) => { z.a.heroes[0].spareUntil = z.a.b.time + 9; }).most).toBeGreaterThan(blow('lennox').most);
    expect(blow('zarkan', (z) => { z.a.heroes[0].combo = 3; }).most).toBeGreaterThan(blow('zarkan').most);
  });
  it('막힌 탄은 자국 없이 먼지만 남긴다', () => {
    const z = face('skadi'), { fx } = scene(z.a); fx.update(z.a, 0); z.u.cooldown = 0; strike(z.a, z.u, z.t); fx.update(z.a, 0.03); z.a.b.projectiles = []; fx.update(z.a, 0.2); expect(fx.load).toEqual({ forms: 0, marks: 1, hits: 1 }); fx.dispose();
  });
  it('그리기 명령은 둘뿐이고, 아무리 많이 쳐도 정한 수를 넘지 않는다', () => {
    const z = face('lennox'), { fx, world } = scene(z.a); expect(world.children.length).toBe(2); expect(world.children.every((o) => !o.visible)).toBe(true); fx.update(z.a, 0);
    for (let n = 0; n < 90; n++) { z.u.cooldown = 0; z.t.cooldown = 0; strike(z.a, z.u, z.t); strike(z.a, z.t, z.u); } fx.update(z.a, 0.03); expect(fx.load.forms).toBeLessThanOrEqual(BLOW.forms); expect(fx.load.marks).toBeLessThanOrEqual(BLOW.marks); expect(fx.load.marks).toBeGreaterThan(50);
    fx.dispose(); expect(world.children.length).toBe(0);
  });
  it('그림은 규칙을 건드리지 않는다: 같은 씨앗이면 그리든 안 그리든 결과가 같다', () => {
    const play = (draw: boolean) => { const a = createArena({ hero: 'lennox', seed: 31 }), s = draw ? scene(a) : null; for (const h of a.heroes) h.ai = true; for (let n = 0; n < 900; n++) { stepArena(a); s?.fx.update(a, n / 30); } return JSON.stringify([a.b.time, a.b.units.map((u) => [u.uid, u.hp, u.pos]), a.heroes.map((h) => [h.kills, h.gold])]); };
    expect(play(true)).toBe(play(false));
  });
  it('휘두르는 동작은 규칙이 피해를 넣는 때에 맞춘다', () => {
    const z = face('velo'); z.u.cooldown = 0; strike(z.a, z.u, z.t); expect(z.a.swings[0].at - z.a.b.time).toBeCloseTo(SWING, 5); expect(z.u.swingAt).toBe(z.a.b.time);
  });
  it('날아가는 모양은 가볍다', () => {
    const g = formsGeometry(), n = g.attributes.position.count, tri = (g.index ? g.index.count : n) / 3; expect(tri).toBeLessThan(3000); expect(g.attributes.aForm.count).toBe(n); g.computeBoundingSphere(); expect(Number.isFinite(g.boundingSphere!.radius)).toBe(true); g.dispose();
    const src = readFileSync('src/arena/basicfx.ts', 'utf8'); expect(src).not.toMatch(/new THREE\.\w*Light\(/); expect(Object.keys(KIND).length).toBe(12);
  });
});
