import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { UnitState } from '../src/engine/types';
import { Actor, type Place } from '../src/arena/hero/actor';
import { Creature } from '../src/arena/hero/beasts';
import { DESIGNS, tailor } from '../src/arena/hero/index';
import { newLive, paint } from '../src/arena/hero/paint';
import { readRig } from '../src/arena/hero/rig';
import { scrapGiant } from '../src/arena/hero/grit';
import { BACK, inkOf, propLag } from '../src/arena/hero/shade';
import { readTroops, Troops } from '../src/arena/hero/troops';

const file = (n: string) => { const b = readFileSync(`public/assets3d/arena/${n}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; }, R = readRig(file('rig.bin'));
const place = (tall: number): Place => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall }), unit = (o = {}) => ({ uid: 1, cooldown: 9, recoil: 0, targetUid: null, cast: null, hp: 1, hitFlash: 0, stats: { maxHp: 1, attackCooldown: 1 }, ...o }) as unknown as UnitState;
/** 그림자 지도를 그리는 순간을 흉내낸다 */
const ink = (o: THREE.Object3D) => { o.updateMatrixWorld(true); o.traverse((q) => { const m = q as THREE.SkinnedMesh; if (m.isSkinnedMesh) m.skeleton.update(); }); o.traverse((q) => { if (q.castShadow) (q.onBeforeShadow as () => void)(); }); };

describe('아레나: 두 장면에 한 번 그리는 그림자 지도에 제 그늘이 밀리지 않는다', () => {
  it('영웅의 몸은 그때의 뼈로, 망토는 그때의 점 자리로 되돌려 읽는다', () => {
    const id = 'grd_hero', a = new Actor(R, tailor(R, id, 0.3), DESIGNS[id].moves), at = place(10), u = unit(); let t = 0; const step = (dx = 0.2) => { at.x += dx; t += 1 / 60; a.update(u, at, t, t); };
    for (let i = 0; i < 20; i++) step(); ink(a.group); const m = inkOf((a.doll.mesh.material as THREE.Material[])[0]), capeM = a.cloth[0].mesh, cape = inkOf(capeM.material as THREE.Material), P = capeM.geometry.attributes, was = Float32Array.from(P.position.array as Float32Array), bones = Float32Array.from(a.doll.mesh.skeleton.boneMatrices!);
    expect([m.how.value, cape.how.value, a.doll.live.uLag.value.length()]).toEqual([BACK.NONE, BACK.NONE, 0]); // 막 그린 장면은 제자리에서
    step(); expect([m.how.value, cape.how.value]).toEqual([BACK.BONES, BACK.CLOTH]); expect(a.doll.live.uLag.value.x).toBeCloseTo(0.2);
    expect([...(m.bones.value!.image.data as Float32Array)]).toEqual([...bones]); expect([...P.aInk.array]).toEqual([...was]); expect([...P.position.array]).not.toEqual([...was]);
    ink(a.group); step(60); expect([m.how.value, a.doll.live.uLag.value.length()]).toEqual([BACK.NONE, 0]); // 순간 이동
    ink(a.group); for (let i = 0; i < 5; i++) step(0); expect([m.how.value, cape.how.value]).toEqual([BACK.NONE, BACK.NONE]); // 그림자를 더는 그리지 않는다
    a.dispose();
  });
  it('몸에서 따로 흔들리는 물건(오연의 종)은 그때의 자리로 되돌린다', () => {
    const id = 'oy_hero', a = new Actor(R, tailor(R, id, 0.3), DESIGNS[id].moves), at = place(10), u = unit(); let t = 0; const step = () => { at.x += 0.2; t += 1 / 60; a.update(u, at, t, t); a.group.updateMatrixWorld(true); }; for (let i = 0; i < 20; i++) step(); ink(a.group);
    const list: THREE.Mesh[] = []; a.group.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh && m.receiveShadow && m.visible && !(m as THREE.SkinnedMesh).isSkinnedMesh && !m.geometry.attributes.aInk) list.push(m); }); const bell = list.find((m) => m.parent !== a.group)!, was = bell.matrixWorld.clone(); step(); (bell.onBeforeRender as () => void)();
    const k = inkOf(bell.material as THREE.Material); expect(k.how.value).toBe(BACK.RIGID); const back = k.back.value.clone().multiply(bell.matrixWorld); back.elements.forEach((x, i) => expect(x).toBeCloseTo(was.elements[i], 3)); a.dispose();
  });
  it('괴수도 그때의 뼈로 되돌린다', () => {
    const c = new Creature('en_spitter', 0.3), at = place(6); let t = 0; const step = () => { at.x += 0.15; t += 1 / 60; c.update(unit(), at, t); }; for (let i = 0; i < 10; i++) step(); ink(c.group); step();
    expect(inkOf((c.doll.mesh.material as THREE.Material[])[0]).how.value).toBe(BACK.BONES); expect(c.doll.live.uLag.value.x).toBeCloseTo(0.15); c.dispose();
  });
  it('병사는 한 명마다 그때의 자리와 자세를 넘긴다', () => {
    const T = new Troops(R, readTroops(file('troops.bin'))), scene = new THREE.Scene(); T.enter(scene); const at = place(6), u = unit({ defId: 'ug_guard' }); let t = 0; const step = (dx: number) => { at.x += dx; t += 1 / 60; T.hooks.place!(u, at, t, t); T.sweep(t); }; step(0); step(0.1);
    const m = scene.children.find((o) => (o as THREE.InstancedMesh).count === 1) as THREE.InstancedMesh, A = m.geometry.attributes, ink = () => (m.onBeforeShadow as () => void)(), lag = () => at.x - A.iOldAt.array[0]; ink(); step(0.1); expect(lag()).toBeCloseTo(0.1); step(0.1); expect(lag()).toBeCloseTo(0.2); ink(); step(0.1); expect(lag()).toBeCloseTo(0.1); step(50); expect(lag()).toBeCloseTo(0);
    // 때리는 동안: 팔이 휘둘러진 만큼이 아니라, 그림자를 그린 때의 자세를 읽는다
    for (let i = 0; i < 60; i++) step(0); Object.assign(u, { targetUid: 9, cooldown: 0.2 }); step(0); u.cooldown = 0.18; step(0); const pose = [...A.iPose.array.slice(0, 4)], turn = at.yaw; ink(); at.yaw += 0.3; u.cooldown = 0.1; step(0);
    expect([...A.iOldPose.array.slice(0, 4)]).toEqual(pose); expect([...A.iPose.array.slice(0, 4)]).not.toEqual(pose); expect(A.iOldTurn.array[1]).toBeCloseTo(Math.sin((turn + Math.PI / 2) / 2)); T.dispose();
  }, 60000);
  it('홀로 서는 물건(고철 거인)은 한 덩이로 그리되, 조각마다 그때의 자리로 되돌린다', () => {
    const g = scrapGiant(), L: THREE.SkinnedMesh[] = [], R0 = { info: { render: { frame: 1 } } }; g.root.traverse((q) => { const m = q as THREE.SkinnedMesh; if (m.isMesh && m.receiveShadow) L.push(m); }); expect(L.length).toBe(1); const m = L[0], sk = m.skeleton, k = inkOf(m.material as THREE.Material), call = (n: 'onBeforeShadow' | 'onBeforeRender') => (m[n] as unknown as (r: unknown) => void)(R0), pose = (t: number) => { g.update(t, 1, t * 5); g.root.updateMatrixWorld(true); sk.update(); };
    expect(sk.bones.length).toBeGreaterThan(30); pose(1); const was = Float32Array.from(sk.boneMatrices!); call('onBeforeShadow'); R0.info.render.frame = 2; pose(1.1); call('onBeforeRender'); expect(k.how.value).toBe(BACK.BONES); expect([...(k.bones.value!.image.data as Float32Array)].slice(0, was.length)).toEqual([...was]); expect([...sk.boneMatrices!].slice(0, was.length)).not.toEqual([...was]);
    R0.info.render.frame = 999; call('onBeforeRender'); expect(k.how.value).toBe(BACK.NONE); let gone = 0; (m.material as THREE.Material).addEventListener('dispose', () => gone++); g.dispose(); expect(gone).toBe(1); expect(k.bones.value).toBeNull();
  });
  it('홀로 서는 물건의 따로 노는 조각은 조각마다 그때의 자리로 되돌린다', () => {
    const root = new THREE.Group(), geo = new THREE.BoxGeometry(), mat = paint({ color: 0x334455, kind: 'metal' }, newLive()), L = [0, 1, 2].map((i) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.position.x = i; root.add(m); return m; }), R0 = { info: { render: { frame: 1 } } }, call = (m: THREE.Mesh, n: 'onBeforeShadow' | 'onBeforeRender') => (m[n] as unknown as (r: unknown) => void)(R0); propLag(root); root.updateMatrixWorld(true);
    expect(new Set(L.map((m) => m.material)).size).toBe(3); expect(new Set(L.map((m) => (m.material as THREE.Material).customProgramCacheKey())).size).toBe(1); // 값은 따로, 셰이더는 하나
    const was = L.map((m) => m.matrixWorld.clone()); for (const m of L) call(m, 'onBeforeShadow'); R0.info.render.frame = 2; L.forEach((m, i) => { m.position.y = i + 1; m.rotation.z = i; }); root.updateMatrixWorld(true);
    L.forEach((m, i) => { call(m, 'onBeforeRender'); const k = inkOf(m.material as THREE.Material); expect(k.how.value).toBe(BACK.RIGID); k.back.value.clone().multiply(m.matrixWorld).elements.forEach((x, j) => expect(x).toBeCloseTo(was[i].elements[j], 5)); });
  });
  it('그늘 읽는 자리를 바꾸는 글이 셰이더에 제대로 들어간다', () => {
    const m = paint({ color: 0x334455, kind: 'cloth' }, newLive()), s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(s as never, null as never);
    for (const x of ['uBoneWas', 'uBack', 'aInk', 'worldPosition.xyz=nowAt;']) expect(s.vertexShader).toContain(x); for (const x of ['uInk', 'uBoneWas', 'uBack', 'uLag']) expect(s.uniforms[x], x).toBeDefined();
  });
});
