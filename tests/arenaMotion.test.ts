import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'fs';
import type { UnitState } from '../src/engine/types';
import { BLOW, BasicFx, TROOP_BASICS } from '../src/arena/basicfx';
import { SWING } from '../src/arena/hero/actor';
import { BEAST_LOOKS, Creature } from '../src/arena/hero/beasts';
import { figureOf, readRig } from '../src/arena/hero/rig';
import { SOLDIERS } from '../src/arena/hero/soldiers';
import { LATE, Troops, bakeReel, readTroops, type Reel } from '../src/arena/hero/troops';
import { MAP_W } from '../src/arena/map';
import { BEASTS, addUnit, bodyOf, look, strike } from '../src/arena/rules';
import { TROOPS, createArena, stepArena } from '../src/arena/sim';

const file = (p: string): ArrayBuffer => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const R = readRig(file('public/assets3d/arena/rig.bin')), T = readTroops(file('public/assets3d/arena/troops.bin')), IDS = Object.keys(SOLDIERS), REELS = new Map<string, Reel>(IDS.map((id) => [id, bakeReel(R, id)])), NEAR = ['lgn_bulwarkGuard', 'ug_shield'];
/** 표의 한 장면에서 그 뼈에 붙은 점(처음 자세의 자리)의 자리 */
const at = (id: string, frame: number, bone: string, p?: THREE.Vector3) => { const r = REELS.get(id)!, f = figureOf(R, SOLDIERS[id].frame), d = r.tex.image.data as unknown as Float32Array, o = (frame * r.bones + f.id(bone)) * 12, v = p ?? f.at(bone); return new THREE.Vector3(...[0, 4, 8].map((k) => d[o + k] * v.x + d[o + k + 1] * v.y + d[o + k + 2] * v.z + d[o + k + 3])); };
const unit = (o: Partial<UnitState> = {}): UnitState => ({ uid: 7, defId: 'ug_shield', side: 'enemy', pos: { x: 0, y: 0 }, hp: 100, stats: { attackCooldown: 1, attackRange: 46, maxHp: 100 }, cooldown: 0, recoil: 0, targetUid: null, hitFlash: 0, slowUntil: 0, facing: 0, ...o }) as unknown as UnitState;
/** 병사 하나를 세우고, 장면마다 무엇을 그리는지 본다 */
const stage = (id: string, uid = 7) => {
  const t0 = new Troops(R, T), scene = new THREE.Scene(); t0.enter(scene); const u = unit({ defId: id, uid }), p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 6 }; let t = 0;
  const step = (dt = 1 / 60) => { t += dt; t0.hooks.place!(u, p as never, t, t); t0.sweep(t); }; const mesh = () => scene.children.find((o) => (o as THREE.InstancedMesh).count === 1) as THREE.InstancedMesh; return { t: t0, u, p, step, frame: () => mesh().geometry.attributes.iPose.array[mesh().geometry.attributes.iPose.array[2] > 0.5 ? 1 : 0], mesh };
};

describe('병사의 동작표', () => {
  it('무기를 드는 동작이 실제로 구워진다: 치기 전에도 서 있는 자세가 아니다', () => {
    for (const id of IDS) { const r = REELS.get(id)!; r.atks.forEach((a, k) => { const rest = at(id, r.idle.from, 'hand_r'), mid = Math.max(...Array.from({ length: Math.floor(r.hits[k] * 30) }, (_, i) => at(id, a.from + i, 'hand_r').distanceTo(rest))); expect(mid, `${id} ${k}`).toBeGreaterThan(id.startsWith('icl') || id === 'ug_lancer' ? 0.03 : 0.1); }); }
  });
  it('근접병은 닿는 순간 칼끝이 앞에 가 있고, 치는 내내 머리를 든다', () => {
    for (const id of NEAR) { const r = REELS.get(id)!; expect(r.atks.length).toBeGreaterThan(1); r.atks.forEach((a, k) => {
      const hit = a.from + Math.round(r.hits[k] * 30), hand = at(id, hit, 'hand_r'), body = at(id, hit, 'pelvis'); expect(hand.z - body.z, `${id} ${k} 손`).toBeGreaterThan(0.3);
      for (let i = 0; i < a.n; i++) { const h = at(id, a.from + i, 'Head'); expect(h.y, `${id} ${k} 머리 ${i}`).toBeGreaterThan(1.2); expect(h.z, `${id} ${k} 앞으로 ${i}`).toBeLessThan(0.45); }
    }); }
  });
  it('공격 장면은 튀지 않고 이어진다', () => {
    for (const id of NEAR) { const r = REELS.get(id)!; for (const a of r.atks) for (let i = 1; i < a.n; i++) expect(at(id, a.from + i, 'pelvis').distanceTo(at(id, a.from + i - 1, 'pelvis')), `${id} ${i}`).toBeLessThan(0.22); }
  });
  it('체력이 다하면 곧바로 무너지고, 넘어지는 모습이 둘이다', () => {
    for (const id of IDS) { const r = REELS.get(id)!; expect(r.deads.length).toBe(2); for (const d of r.deads) { expect(at(id, d.from + 10, 'Head').distanceTo(at(id, d.from, 'Head')), id).toBeGreaterThan(0.25); expect(at(id, d.from + d.n - 1, 'Head').y, id).toBeLessThan(0.4); } }
  });
});

describe('병사가 움직이는 때', () => {
  it('다음 공격까지 남은 시간이 0 이 되는 때 닿는 장면을 그린다. 드는 빠르기는 병사마다 달라도 닿는 때는 같다', () => {
    for (const uid of [3, 7, 12, 31]) for (const id of NEAR) { const s = stage(id, uid); s.u.targetUid = 9; s.u.cooldown = 1; while (s.u.cooldown > 1 / 60) { s.u.cooldown -= 1 / 60; s.step(); } const r = REELS.get(id)!, f = s.frame(), k = r.atks.findIndex((a) => f >= a.from && f < a.from + a.n); expect(k, `${id} ${uid}`).toBeGreaterThanOrEqual(0); expect(Math.abs((f - r.atks[k].from) / 30 - r.hits[k]), `${id} ${uid}`).toBeLessThan(0.07); s.t.dispose(); }
  }, 60000);
  it('곁에 선 병사끼리 다른 칼질을 한다', () => {
    const r = REELS.get('ug_shield')!, seen = new Set<number>(); for (let uid = 1; uid < 12; uid++) { const s = stage('ug_shield', uid); s.u.targetUid = 9; s.u.cooldown = 0.1; s.step(); const f = s.frame(); seen.add(r.atks.findIndex((a) => f >= a.from && f < a.from + a.n)); s.t.dispose(); } expect(seen.has(0) && seen.has(1)).toBe(true);
  }, 60000);
  it('휘두르고 나서 피해가 들어가는 병력만 닿는 장면을 늦춘다 (규칙과 같은 목록)', () => {
    const a = createArena({ hero: 'lennox', seed: 3 }); a.nextWave = 1e9; const foe = bodyOf(a, a.heroes[3])!; foe.pos = { x: MAP_W / 2 + 40, y: 500 }; foe.hp = foe.stats.maxHp = 9000;
    for (const id of IDS) { const u = addUnit(a, id, 'player', 'allyAI', { x: MAP_W / 2, y: 500 }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, grown: 1 } as never, { hp: 100, atk: 5, cd: 1, range: 100, speed: 0, body: 12 }); look(a); a.swings = []; u.cooldown = 0; expect(strike(a, u, foe), id).toBe(true); expect(a.swings.length > 0, id).toBe(LATE.has(id)); if (LATE.has(id)) expect(a.swings[0].at - a.b.time).toBeCloseTo(SWING, 5); }
  });
  it('맞으면 옅게만 번쩍인다', () => { const s = stage('ug_guard'); s.step(); s.u.hitFlash = 0.12; s.step(); expect(s.mesh().geometry.attributes.iMisc.array[1]).toBeGreaterThan(0.1); expect(s.mesh().geometry.attributes.iMisc.array[1]).toBeLessThan(0.5); s.t.dispose(); }, 60000);
  it('쏘는 병사는 총구가 가슴 앞에 있고, 칼 든 병사에게는 총구가 없다', () => {
    for (const id of [...IDS]) { const s = stage(id); s.step(); const v = s.t.tipOf(7, new THREE.Vector3()); if (SOLDIERS[id].muzzle) { expect(v, id).not.toBeNull(); expect(v!.x, id).toBeGreaterThan(1); expect(v!.y).toBeGreaterThan(2); } else expect(v).toBeNull(); s.t.dispose(); }
  }, 60000);
});

describe('괴수의 몸짓', () => {
  it('웅크렸다가 튀어나가는 사이가 한 장면에 끊기지 않고, 친 순간 가장 앞에 있다', () => {
    for (const id of Object.keys(BEAST_LOOKS)) {
      const c = new Creature(id, 0.3), u = unit({ defId: id, targetUid: 9, cooldown: 1 }), p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 6 }, body = c.doll.bones[c.doll.mesh.skeleton.bones.findIndex((b) => b.name === 'body')], z: number[] = []; let t = 0;
      for (let i = 0; i < 120; i++) { t += 1 / 60; u.cooldown -= 1 / 60; u.recoil = Math.max(0, u.recoil - 4 / 60); if (u.cooldown <= 1e-6) { u.cooldown = 1.2; u.recoil = 1; } c.update(u, p as never, t); z.push(body.position.z * (BEAST_LOOKS[id].spit ? -1 : 1)); }
      const top = z.indexOf(Math.max(...z)); expect(Math.abs(top - 59), id).toBeLessThan(6); let jump = 0; for (let i = 1; i < z.length; i++) jump = Math.max(jump, Math.abs(z[i] - z[i - 1])); expect(jump, id).toBeLessThan((Math.max(...z) - Math.min(...z)) * 0.4); c.dispose();
    }
  });
});

describe('병사와 괴수의 평타 그림', () => {
  const field = () => { const a = createArena({ hero: 'lennox', seed: 9 }); for (const h of a.heroes) { h.ai = false; const u = bodyOf(a, h)!; u.cooldown = 1e9; } a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; const me = bodyOf(a, a.heroes[0])!; me.pos = { x: MAP_W / 2, y: 560 }; const add = (def: string, side: 'player' | 'enemy', dx: number, dy = 0) => addUnit(a, def, side, side === 'player' ? 'allyAI' : 'enemyAI', { x: MAP_W / 2 + dx, y: 500 + dy }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, grown: 1 } as never, { hp: 9000, atk: 5, cd: 1, range: 300, speed: 0, body: 12 }); return { a, add }; };
  const view = () => { const world = new THREE.Scene(); return { world, fx: new BasicFx({ world, unit: 0.05, heightAt: () => 0, puff: () => { /* 없음 */ } } as never) }; };
  it('판에 나오는 병사와 괴수가 모두 표에 있고, 맞붙는 몸은 규칙의 탄을 그리지 않는다', () => {
    for (const id of [...Object.values(TROOPS).flatMap((t) => [t.def.player, t.def.enemy]), ...Object.values(BEASTS).map((b) => b.def)]) expect(TROOP_BASICS[id], id).toBeTruthy();
    for (const id of Object.keys(TROOP_BASICS)) { const { a, add } = field(), u = add(id, 'player', 0), v = add('ug_shield', 'enemy', 60), { fx } = view(); look(a); fx.update(a, 0); u.cooldown = 0; expect(strike(a, u, v), id).toBe(true); expect(fx.take(a.b.projectiles).length, id).toBe(a.b.projectiles.length); fx.update(a, 0.03); expect(fx.take(a.b.projectiles), id).toEqual([]); u.cooldown = v.cooldown = 1e9; if (TROOP_BASICS[id].near) expect(fx.load.marks, id).toBe(0); else { stepArena(a); fx.update(a, 0.05); expect(fx.load.hits, id).toBe(0); expect(fx.load.marks, id).toBeGreaterThan(0); } let hits = 0; for (let n = 2; n < 24; n++) { stepArena(a); fx.update(a, n / 30); hits = Math.max(hits, fx.load.hits); } expect(hits, id).toBeGreaterThan(0); fx.dispose(); }
  });
  it('큰 난전에서도 그리기 명령은 둘이고, 병사 자국이 영웅 자국의 자리를 밀어내지 않는다', () => {
    const { a, add } = field(), { fx, world } = view(), L = Array.from({ length: 24 }, (_, i) => [add(i % 2 ? 'lgn_bulwarkGuard' : 'v07_shockRifleman', 'player', -30, i * 6), add(i % 2 ? 'ug_shield' : 'ug_guard', 'enemy', 30, i * 6)]); look(a); fx.update(a, 0); let t = 0;
    for (let k = 0; k < 12; k++) { for (const [u, v] of L) { u.cooldown = v.cooldown = 0; strike(a, u, v); strike(a, v, u); } stepArena(a); fx.update(a, t += 1 / 30); expect(world.children.length).toBe(2); expect(fx.load.marks).toBeLessThanOrEqual(BLOW.marks * 0.8); expect(fx.load.hits).toBeLessThanOrEqual(BLOW.hits * 0.6 + 1); } fx.dispose();
  });
});
