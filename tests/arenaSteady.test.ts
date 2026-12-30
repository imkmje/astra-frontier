import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { UnitState } from '../src/engine/types';
import { Actor, type Place } from '../src/arena/hero/actor';
import { Cloth, type Capsule } from '../src/arena/hero/cloth';
import { fornaxMoves } from '../src/arena/hero/fornax';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { readRig } from '../src/arena/hero/rig';
import { elbow, swivel } from '../src/arena/hero/steady';
import { Troupe } from '../src/arena/hero/troupe';
import { Seats } from '../src/arena/seats';

const b = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const place = (tall: number): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall }), unit = (o = {}) => ({ uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 }, ...o }) as unknown as UnitState;

describe('아레나: 자세가 한 장면에 껑충 바뀌지 않는다', () => {
  it('팔꿈치가 굽을 쪽이 뒤집혀도 천천히 돌아간다', () => {
    const was = elbow(), body = new THREE.Quaternion(), axis = V(1, 0, 0), h = V(0, -1, 0); swivel(h, axis, was, body, 1, 1 / 60); expect(h.y).toBeCloseTo(-1); let last = h.clone(), n = 0;
    for (; n < 60; n++) { h.set(0, 1, 0.01); swivel(h, axis, was, body, 1, 1 / 60); expect(h.angleTo(last)).toBeLessThan(34 / 60 + 1e-3); expect(h.length()).toBeCloseTo(1); last = h.clone(); if (h.y > 0.99) break; } expect(n).toBeGreaterThan(3); expect(n).toBeLessThan(12);
  });
  it('몸이 통째로 돌면 팔꿈치도 붙들리지 않고 함께 돈다', () => {
    const was = elbow(), h = V(0, 0, 1); swivel(h, V(1, 0, 0), was, new THREE.Quaternion(), 1, 1 / 60); const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 2); h.set(0, 0, 1).applyQuaternion(q); const to = h.clone(); swivel(h, V(1, 0, 0).applyQuaternion(q), was, q, 0, 1 / 60); expect(h.distanceTo(to)).toBeLessThan(1e-3);
  });
  it('두 손 무기를 휘두르고 스킬을 쓰고 쓰러지는 동안 팔이 한 장면에 뒤집히지 않는다', () => {
    for (const id of ['fnx_hero', 'grd_hero', 'vlo_knight', 'odr_hero']) {
      const a = new Actor(R, tailor(R, id, 0.3), DESIGNS[id].moves), at = place(10), u = unit() as unknown as { cast: unknown }, B = a.doll.bones.filter((o) => /^(upperarm|lowerarm|hand|thigh|calf)_/.test(o.name)); let t = 0, was = B.map((o) => o.quaternion.clone()), film = new Float32Array(0), worst = 0; const shown = () => (a as unknown as { shown: { q: Float32Array } }).shown.q, q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
      const step = () => { at.x += 0.1; t += 1 / 60; a.update(u as unknown as UnitState, at, t, t); const f = Float32Array.from(shown()); if (film.length) { let most = 0; for (let i = 0; i < f.length; i += 4) most = Math.max(most, q0.fromArray(f, i).angleTo(q1.fromArray(film, i))); B.forEach((o, i) => { worst = Math.max(worst, o.quaternion.angleTo(was[i]) - most); }); } film = f; was = B.map((o) => o.quaternion.clone()); };
      for (let i = 0; i < 30; i++) step(); for (const c of Object.keys(DESIGNS[id].moves.casts)) { u.cast = { ability: c, slot: c, remaining: 0.3, total: 0.3 }; for (let i = 0; i < 18; i++) step(); u.cast = null; for (let i = 0; i < 90; i++) step(); }
      expect(worst, id).toBeLessThan(27 / 60 + 0.02); a.dispose();
    }
  }, 60000);
});

describe('아레나: 포르낙스의 앞치마', () => {
  it('빨리 돌아도 자락이 다리 뒤로 넘어가지 않는다', () => {
    const c = new Cloth(fornaxMoves.cloth![0], new THREE.MeshStandardMaterial()), m = new THREE.Matrix4(), P = c.mesh.geometry.attributes.position; let yaw = 0, low = 9;
    for (let i = 0; i < 120; i++) { if (i > 30) yaw += 8 / 60; m.makeRotationY(yaw); const legs: Capsule[] = [0.09, -0.09].map((x) => ({ a: V(x, 0.95, 0).applyMatrix4(m), b: V(x, 0.5, 0).applyMatrix4(m), r: 0.11 * 1.75 })); c.step(m, 1, 1 / 60, i / 60, legs, V(0, 0, 0), 0, m, m); if (i > 30) { const back = m.clone().invert(), v = V(0, 0, 0); for (let j = 0; j < P.count; j++) low = Math.min(low, v.fromBufferAttribute(P, j).applyMatrix4(back).z); } }
    expect(low).toBeGreaterThan(0.05); c.dispose();
  });
});

describe('아레나: 되살아난 영웅의 옛 몸', () => {
  it('새 몸이 한 번 선 뒤에 치워, 오래 싸워도 쌓이지 않는다. 살아서 숨은 몸은 그대로 둔다', () => {
    const T = new Troupe(R, 0.3, 0), scene = new THREE.Scene(); T.enter(scene, []); let t = 0, live = [1, 2]; const show = (ids: number[], sec: number) => { for (let i = 0; i < sec * 5; i++) { t += 0.2; for (const uid of ids) T.hooks.place!(unit({ uid, defId: uid === 2 ? 'odr_hero' : 'fnx_hero', side: 'player', pos: { x: 0, y: 0 } }), place(10) as never, t, t); T.sweep(t, (uid) => live.includes(uid)); } };
    show([1, 2], 1); expect(scene.children.length).toBe(2); show([1], 6); expect(scene.children.length).toBe(2); // 2번은 살아서 숨었다
    live = [2]; show([], 6); expect(scene.children.length).toBe(2); // 아직 새 몸이 없으니 남겨 둔다
    for (let uid = 10; uid < 20; uid++) { live = [2, uid]; show([uid], 5); expect(scene.children.length).toBe(2); } T.dispose(); expect(scene.children.length).toBe(0);
  }, 60000);
  it('옛 몸에 달렸던 부품의 도형과 재질도 버리고, 새 몸과 함께 쓰는 것은 남긴다', () => {
    for (const id of ['ign_hero', 'adoh_hero', 'icl_hero', 'mr_hero']) {
      const T = new Troupe(R, 0.3, 0), scene = new THREE.Scene(); T.enter(scene, []); let t = 0, live = [1]; const cast = (T as unknown as { cast: Map<number, { actor: Actor }> }).cast, show = (uid: number, sec: number) => { for (let i = 0; i < sec * 5; i++) { t += 0.2; T.hooks.place!(unit({ uid, defId: id, side: 'player', pos: { x: 0, y: 0 } }), place(10) as never, t, t); T.sweep(t, (q) => live.includes(q)); } };
      show(1, 1); const old = cast.get(1)!.actor, own = [...old.gears()], gone = new Set<unknown>(); for (const x of own) (x as THREE.Material).addEventListener('dispose', () => gone.add(x)); let suit = 0; old.suit.geo.addEventListener('dispose', () => suit++);
      live = [2]; show(2, 5); expect(cast.has(1), id).toBe(false); const next = cast.get(2)!.actor.gears(); expect(own.length, id).toBeGreaterThan(0);
      for (const x of own) expect(gone.has(x), `${id} ${x.type}`).toBe(!next.has(x)); expect(suit, id).toBe(0); T.dispose();
    }
  }, 60000);
  it('무기 끝을 적어 두는 자리표는 영웅마다 하나만 쥔다', () => {
    const S = new Seats<string>(); for (let n = 0; n < 40; n++) for (const h of [0, 1, 5]) S.set(h, 100 + n * 10 + h, `${h}-${n}`);
    expect(S.size).toBe(3); expect(S.get(495)).toBe('5-39'); expect(S.has(485)).toBe(false); S.set(0, 490, '새것'); expect(S.get(490)).toBe('새것'); expect(S.size).toBe(3); S.clear(); expect(S.size).toBe(0);
  });
});
