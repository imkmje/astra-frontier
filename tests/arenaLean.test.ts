import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Actor } from '../src/arena/hero/actor';
import { DESIGNS, hold, tailor } from '../src/arena/hero/index';
import { against, lift, loadSimplifier, paired, pieces, shadeOn, slim, SLIM } from '../src/arena/hero/lean';
import { normals } from '../src/arena/hero/cloth';
import { newLive, paint, type Look } from '../src/arena/hero/paint';
import { share } from '../src/arena/hero/lean';
import { readRig } from '../src/arena/hero/rig';
import type { Suit } from '../src/arena/hero/stage';
import { castAll, gather, Pins, stageArena } from '../src/arena/rehearse';
import { bodyOf } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

const bin = readFileSync('public/assets3d/arena/rig.bin'), R = readRig(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer);

describe('아레나: 전장용으로 줄인 몸', () => {
  it('세모는 크게 줄고, 재질 묶음·겉크기·뼈는 그대로다. 원래 몸은 건드리지 않는다', async () => {
    const Z = await loadSimplifier(); expect(Z).not.toBeNull();
    for (const id of ['vlo_knight', 'jn_hero', 'vlk_hero']) {
      const s = tailor(R, id, 0.65), before = s.geo.index!.count, q = slim(s, Z!, SLIM.normal), box = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; }, a = box(s.geo), b = box(q.geo);
      expect(s.geo.index!.count).toBe(before); expect(q.tris).toBeLessThan(s.tris * 0.65); expect(q.geo.groups.length).toBe(s.geo.groups.length); expect(q.geo.groups.map((g) => g.materialIndex)).toEqual(s.geo.groups.map((g) => g.materialIndex));
      for (const k of ['min', 'max'] as const) expect(a[k].distanceTo(b[k])).toBeLessThan(0.012);
      expect(q.shade!.index!.count / 3).toBeLessThan(s.tris * 0.12); expect(Object.keys(q.shade!.attributes).sort()).toEqual(['position', 'skinIndex', 'skinWeight']);
      expect(Object.keys(q.geo.attributes).sort()).toEqual(Object.keys(s.geo.attributes).sort());
    }
  });
  it('뒤집힌 세모가 늘지 않는다 (이그나의 머리띠)', async () => {
    const Z = (await loadSimplifier())!, s = tailor(R, 'ign_hero', 0.65), q = slim(s, Z, SLIM.normal), rate = (g: THREE.BufferGeometry, i: number) => against((g.index!.array as Uint32Array).subarray(g.groups[i].start, g.groups[i].start + g.groups[i].count), g.attributes.position.array as Float32Array, g.attributes.normal.array as Float32Array);
    q.geo.groups.forEach((_, i) => expect(rate(q.geo, i), `묶음 ${i}`).toBeLessThan(rate(s.geo, i) + 0.03)); expect(q.tris).toBeLessThan(s.tris * 0.7);
  });
  it('천의 방향: 숫자로만 센 값이 벡터로 센 값과 같다', () => {
    const W = 5, H = 4, A = Float32Array.from({ length: W * H * 3 }, (_, i) => Math.sin(i * 1.7) + (i % 3 === 0 ? (i / 3) % W : i % 3 === 1 ? -Math.floor(i / 3 / W) : 0)), B = new Float32Array(A.length); normals(A, B, W, H);
    const at = (i: number, j: number) => new THREE.Vector3().fromArray(A, (Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))) * 3);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = at(i, j + 1).sub(at(i, j - 1)).cross(at(i + 1, j).sub(at(i - 1, j))).normalize(); n.toArray().forEach((v, k) => expect(B[(j * W + i) * 3 + k]).toBeCloseTo(v, 4)); }
  });
  it('등을 맞댄 두 겹은 묶고, 가는 조각과 한 겹짜리는 묶지 않는다', () => {
    const plate = (z: number, n: number) => [[0, 0, z], [1, 0, z], [0, 1, z], [1, 1, z]].map((p) => ({ p, n: [0, 0, n] })), V = [...plate(0, 1), ...plate(-0.001, -1), ...plate(0.5, 1)], P = Float32Array.from(V.flatMap((v) => v.p)), N = Float32Array.from(V.flatMap((v) => v.n)), weld = Uint32Array.from(V.keys()), ix = [0, 4, 8].flatMap((o) => [0, 1, 2, 1, 3, 2].map((i) => i + o)), all = pieces(ix, P, weld);
    expect([...all.thin]).toEqual(Array(12).fill(0)); expect(all.size[0]).toBeCloseTo(Math.SQRT2, 3);
    expect([...paired(P, N, weld, all.thin, 0.002)]).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0]);
    expect([...paired(P, N, weld, new Uint8Array(12).fill(1), 0.002)]).toEqual(Array(12).fill(0));
  });
  it('그림자용 몸은 그림자를 그릴 때만 세모를 내고, 몸의 castShadow 를 대신 받는다', () => {
    const g = new THREE.BoxGeometry(), root = new THREE.Group(), m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); m.castShadow = true; root.add(m); m.bind(new THREE.Skeleton([new THREE.Bone()]), new THREE.Matrix4());
    const dark = new THREE.BoxGeometry(); shadeOn(m, dark); const s = root.children.find((o) => o.name === 'shade') as THREE.SkinnedMesh; const call = (f: unknown) => (f as () => void)();
    expect(m.castShadow).toBe(false); expect(s.castShadow).toBe(true); expect(dark.drawRange.count).toBeLessThan(0); call(s.onBeforeShadow); expect(dark.drawRange.count).toBe(36); call(s.onAfterShadow); expect(dark.drawRange.count).toBeLessThan(0);
    m.castShadow = false; expect(s.castShadow).toBe(false);
  });
});

describe('아레나: 셰이더 나눠 쓰기', () => {
  it('넷째 자리까지 적은 숫자만 값 묶음으로 뺀다', () => {
    expect(lift('float a=0.1250*x; vec3 b=vec3(1.0,.5,12.0000); float c=0.12;')).toEqual({ text: 'uniform float uLit[2];\nfloat a=uLit[0]*x; vec3 b=vec3(1.0,.5,uLit[1]); float c=0.12;', k: [0.125, 12] });
    expect(lift('float a=1.;').k).toEqual([]);
  });
  it('쇠·천·돌·가죽·껍질은 금과 벗겨진 칠까지 프로그램 하나를 나눠 쓰고, 빛과 허공은 따로 쓴다', () => {
    const L = newLive(), key = (o: Partial<Look>) => { const m = paint({ color: 0x334455, kind: 'cloth', ...o }, L); share(m); return m.customProgramCacheKey(); }, one = key({}), old = paint({ color: 0xaa4422, kind: 'steel' }, L);
    expect(old.customProgramCacheKey()).not.toBe(one); // 나누기 전에는 재질마다 다르다
    for (const kind of ['steel', 'cloth', 'stone', 'hide', 'scale'] as const) for (const o of [{}, { color: 0xaa4422, freq: 90, bump: 2.2 }, { crack: { freq: 9, w: 0.06, color: 0xff6622, glow: 2, spread: 0.7 } }, { chip: { color: 0xbbbbcc, amt: 0.6, freq: 7 } }]) expect(key({ kind, ...o }), kind).toBe(one);
    expect(key({ kind: 'glow' })).not.toBe(one); expect(key({ kind: 'void' })).not.toBe(one);
  });
  it('영웅마다 부품까지 달고 재질 글을 덧고칠 때, 찾는 자리가 모두 있다', () => {
    const real = String.prototype.replace, missed: string[] = []; let tried = 0;
    for (const id of Object.keys(DESIGNS)) {
      const suit = tailor(R, id, 0.3);
      String.prototype.replace = function (this: string, ...a: [never, never]) { if (this.length > 1000 && typeof a[0] === 'string') { tried++; if (!this.includes(a[0]) && !(a[0] as string).startsWith('vec3(')) missed.push(`${id}: ${a[0]}`); } return real.apply(this, a); } as typeof real;
      try { new Actor(R, suit, DESIGNS[id].moves); } finally { String.prototype.replace = real; }
    }
    expect(missed).toEqual([]); expect(tried).toBeGreaterThan(1000); // 야누의 vec3( 색은 있는 재질에서만 바꾼다. 재질 글은 몸을 세울 때 share 가 한 번 만들어 본다
  }, 2500 * Object.keys(DESIGNS).length);
});

describe('아레나: 쌓이지 않게', () => {
  it('몸은 최근 것 몇 벌만 남기고, 밀려난 것은 버린다', () => {
    const gone: string[] = [], shelf = new Map<string, Suit>(), mk = (k: string) => { const geo = new THREE.BufferGeometry(); geo.addEventListener('dispose', () => gone.push(k)); return { geo } as Suit; };
    for (const k of ['a', 'b', 'c']) hold(shelf, k, mk(k), 3); hold(shelf, 'a', shelf.get('a')!, 3); hold(shelf, 'd', mk('d'), 3);
    expect(gone).toEqual(['b']); expect([...shelf.keys()]).toEqual(['c', 'a', 'd']);
  });
  it('붙들어 둔 재질은 버려도 남아 있다가, 놓으면 버려진다', () => {
    const pins = new Pins(), a = new THREE.MeshBasicMaterial(), b = new THREE.MeshBasicMaterial(); let n = 0; for (const m of [a, b]) m.addEventListener('dispose', () => n++);
    pins.hold(a, 'k'); pins.hold(b, 'k'); a.dispose(); b.dispose(); expect(pins.size).toBe(1); expect(n).toBe(1); pins.release(); expect(n).toBe(2); a.dispose(); expect(n).toBe(3);
    const g = new THREE.Group(); g.add(new THREE.Mesh(undefined, a)); expect(pins.fresh(g)).toEqual([a]); expect(pins.fresh(g)).toEqual([]);
  });
});

describe('아레나: 예행연습', () => {
  it('가짜 판은 같은 영웅으로 스킬을 쓰고, 진짜 판은 그대로다', () => {
    const a = createArena({ hero: 'arche', seed: 3, teams: { player: ['arche', 'aster', 'echo'], enemy: ['volkova', 'rien', 'magna'] } }), was = JSON.stringify(a.b.units.map((u) => [u.uid, u.pos, u.hp])), f = stageArena(a);
    expect(f.heroes.map((h) => h.def.key)).toEqual(a.heroes.map((h) => h.def.key)); gather(f);
    for (const side of ['player', 'enemy'] as const) for (const slot of [0, 1, 2, 3]) { gather(f); castAll(f, side, slot); expect(f.heroes.filter((h) => h.side === side && h.cds[slot] > 0).length).toBeGreaterThan(0); for (let i = 0; i < 90; i++) stepArena(f); }
    expect(f.heroes.every((h) => !!bodyOf(f, h))).toBe(true); expect(JSON.stringify(a.b.units.map((u) => [u.uid, u.pos, u.hp]))).toBe(was);
  });
});
