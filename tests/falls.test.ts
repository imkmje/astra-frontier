// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { unitById } from '../src/data/registry';
import { fallOf, type FallLook } from '../src/data/fall';
import { Falls, MAX_PIECES } from '../src/render3d/falls';
import type { FX } from '../src/mockup/fx';

const fx = () => ({ glow: { add: vi.fn() }, smoke: { add: vi.fn() } }), C = new THREE.Color('#88ccff');
const of = (id: string) => { const u = unitById.get(id); if (!u) throw new Error(id); return fallOf(u); };

describe('5.154 몸의 재질대로 쓰러진다', () => {
  it('기계만 불덩이로 터진다', () => {
    expect(of('en_crusher')).toBe('blast'); expect(of('icl_scoutCar')).toBe('blast');
    expect(of('en_infantry')).toBe('blast'); expect(of('v07_shockRifleman')).toBe('human'); expect(of('v07_heavyDropper')).toBe('armor');
    expect(of('en_colossus')).toBe('stone'); expect(of('en_mite')).toBe('crystal'); expect(of('bor_colossus')).toBe('ice');
    expect(of('rie_requiem')).toBe('ghost'); expect(of('ru_ancient')).toBe('wood'); expect(of('en_carapace')).toBe('beast');
    for (const u of unitById.values()) if (u.tags.includes('hero')) expect(['crystal', 'ice'], u.id).not.toContain(fallOf(u)); // 사람 모습의 영웅은 깨지지 않는다
  });
  it('조각은 땅에 닿아 멈추고, 수를 넘지 않으며, 다 사라진다', () => {
    const f = new Falls(fx() as unknown as FX, () => 3);
    for (let i = 0; i < 20; i++) f.fall('stone', i, 3, 0, 2, C);
    expect(f.count('rock')).toBe(MAX_PIECES);
    for (let t = 0; t < 1.5; t += 1 / 60) f.update(1 / 60);
    const m = new THREE.Matrix4(), mesh = f.group.children[0] as THREE.InstancedMesh; expect(mesh.count).toBe(MAX_PIECES);
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); expect(m.elements[13]).toBeGreaterThanOrEqual(3); expect(m.elements[13]).toBeLessThan(8); }
    for (let t = 0; t < 4; t += 1 / 60) f.update(1 / 60);
    expect(f.count('rock')).toBe(0); expect(mesh.visible).toBe(false);
  });
  it('어떤 모습이든 무언가 보이고 지나치게 많지 않다', () => {
    for (const l of ['armor', 'human', 'wood', 'crystal', 'ice', 'stone', 'ghost'] as FallLook[]) for (const size of [0.45, 2.2]) {
      const a = fx(), f = new Falls(a as unknown as FX, () => 0); f.fall(l, 0, 0, 0, size, C);
      const n = a.glow.add.mock.calls.length + a.smoke.add.mock.calls.length; expect(n + f.count('shard') + f.count('rock') + f.count('chip'), l).toBeGreaterThan(3); expect(n, l).toBeLessThan(60);
    }
  });
});
